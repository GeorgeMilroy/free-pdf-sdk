# Architecture

Free PDF SDK is a white-label, embeddable PDF viewer and annotator for the web. It is
[pdfcraft](https://github.com/storytold/pdfcraft) (Rust, egui, MIT OR Apache-2.0) compiled to
WebAssembly, wrapped in a typed JavaScript API. This document describes how it is built, how the
host page and the viewer talk, and how pdfcraft updates flow in.

## Overview

```
 host page (e.g. a Vue 3 app)                             same origin
 ┌────────────────────────────────────────────┐
 │ import { FreePdf } from "@mecorelabs/free-pdf-sdk"      │
 │ viewer = await FreePdf.init(el, options)    │      postMessage (protocol v1)
 │   js/ wrapper: RPC client, typed API ───────┼──────────────┐ requests ▼  ▲ replies, events
 └────────────────────────────────────────────┘              │
 ┌────────── <iframe src="<baseUrl>/viewer/index.html#ch=…"> ┴───────────────────────┐
 │ crates/viewer (wasm32): bridge.rs (RPC server) → host.rs (Viewer: eframe::App)    │
 │   wraps pdfcraft-ui-egui::PdfCraftApp, calls fps-core operations between frames    │
 │ crates/core: protocol + validation, XFDF reading, document operations (engine)     │
 │ pdfcraft crates (git deps, one pinned commit, patched by the fork branch)          │
 └────────────────────────────────────────────────────────────────────────────────────┘
```

* **One iframe per viewer.** Each viewer is an isolated browsing context: the egui canvas
  cannot read the host's CSS or steal its keyboard focus, and several viewers on one page don't
  share state. The iframe is on the host's own origin (the host serves the SDK folder), which
  lets the protocol check origins strictly.
* **The wrapper owns the network.** `document.url` is fetched by the wrapper in the host page,
  with the host's credentials and CORS rules; the viewer only ever receives bytes.
* **No handwritten logic in the iframe page.** `viewer/index.html` only boots the wasm.

## Repository layout

| Path | What |
|---|---|
| `crates/core` (`fps-core`) | Protocol types and validation, `disabledElements`, XFDF reading and threading, document operations over `pdfcraft-engine`. No egui: tested natively and fast. |
| `crates/viewer` (`fps-viewer`) | The wasm binary: `bridge.rs` (postMessage), `host.rs` (wraps `PdfCraftApp`, dispatches requests, emits events), `branding.rs`. Its pdfcraft/egui dependencies are wasm-only, so native workspace builds stay light. |
| `crates/brand` (`fps-brand`) | Reads `brand/` (name, accent, About text, SVG logos) at compile time. |
| `brand/` | Replaceable placeholder logos and `brand.toml`. |
| `viewer/index.html` | Template of the iframe page; `build.ps1` fills in the hashed file names. |
| `js/` | The npm package `@mecorelabs/free-pdf-sdk`: TypeScript, ESM + `.d.ts`. |
| `tests/` (`fps-tests`) | Synthetic fixtures (PDFs generated in code, hand-written XFDF) and integration tests. |
| `e2e/` | Playwright tests of the public API on `examples/vanilla`, headless Chromium. |
| `scripts/` | `build.ps1`, `update-upstream.ps1`, `release.ps1`, `serve.mjs`, `collect-notices.mjs`. |
| `third-party/` | Licences and notices of everything the wasm embeds (generated). |

`crates/core` exists in addition to the requested layout so that the protocol, validation and
document logic are unit-tested natively in seconds, without compiling eframe and wgpu.

## pdfcraft as a dependency

* pdfcraft is never copied. `Cargo.toml` depends on `pdfcraft-ui-egui`, `pdfcraft-engine`,
  `pdfcraft-render`, `pdfcraft-xfdf`, `pdfcraft-cos` (and others) as git dependencies on
  `https://github.com/storytold/pdfcraft`, all at one full commit (`rev = "<40 hex>"`).
* pdfcraft's own root `[patch.crates-io]` is not inherited by git dependents, so our workspace
  repeats it: the crates pdfcraft vendors (lopdf, vello_common, vello_cpu) come from the same
  fork commit; hayro, hayro-interpret, hayro-syntax, hayro-cmap, hayro-postscript, hayro-jbig2,
  krilla and linesweeper from storytold/craft-libs at the revision pdfcraft names;
  and the egui family and winit from the storytold/egui and storytold/winit git revisions
  pdfcraft pins. The viewer's own `craft` dependency is at the craft-libs revision pdfcraft
  names as well. `update-upstream.ps1` moves only the pdfcraft revisions: when pdfcraft's list
  changes, mirror it in `Cargo.toml` and here.
* Hooks pdfcraft lacks live as small commits on the fork branch `free-pdf-sdk/patches` of
  `https://github.com/GeorgeMilroy/pdfcraft`, on top of the upstream commit the SDK pins (from
  `upstream/main`, or a release tag such as `v0.23.2` with `update-upstream.ps1 -Upstream`). A
  `[patch."https://github.com/storytold/pdfcraft"]` section points every pdfcraft crate at that
  branch's commit. `Cargo.lock` is committed.
* Before the fork commit is pushed, `scripts/dev-env.ps1 -LocalFork <clone>` makes Cargo fetch
  it from a local clone (process-scoped git `insteadOf`); the manifests always name the real URL.

### Patches (fork branch `free-pdf-sdk/patches`)

Each patch is one concern, an opt-in hook whose default leaves pdfcraft unchanged, and written
so it can go upstream as a PR. We first checked what `PdfCraftApp`'s public API allows from
outside; these could not be done from outside:

| Patch | Why it must be inside pdfcraft |
|---|---|
| `free-pdf-sdk: add a Brand hook …` | Logos are `include_bytes!` in widgets.rs; "PdfCraft"/"ArtCraft" are literals in the window title, About, Home, the tab strip's Discord button, Help links and the translated catalogs. `brand::set(Brand)` replaces them; `Brand::default()` is PdfCraft. Translations are renamed at lookup time, so no catalog changes. |
| `free-pdf-sdk: add a UI profile …` | There is no locked read-only mode (`Mode::Read` can be left) and no way to hide commands, tools or tool groups. `PdfCraftApp::profile` hides ids and locks edits; the default profile changes nothing. |
| `free-pdf-sdk: keep community links out of the palette …` | Completes the Brand hook: with `community_links` off, the Discord/web/GitHub commands are also absent from the command palette and refused by `execute`. |
| `free-pdf-sdk: make the ArtCraft marks an opt-out cargo feature` | `Brand::default()` embedded the ArtCraft SVGs, so they were in every binary. The `artcraft-marks` feature (default on) gates them; the SDK depends on `pdfcraft-ui-egui` with `default-features = false`, so the trademarks are not compiled in. |
| `free-pdf-sdk: count only the groups a profile shows when collapsing All tools` | Completes the UI profile: the collapsed All tools list took the first 14 catalogue groups before skipping hidden ones, so annotate mode's Measure objects (16th) sat behind View more. |
| `free-pdf-sdk: add an opt-in tools rail …` | With the mode tabs hidden, a closed Tools panel (or one Read mode hides) lost their way back; the ways left, such as the View menu and the command palette, are easy to miss. `UiProfile::tools_rail` draws a rail on the Tools panel side: Tools reopens it as it was (leaving Read mode), and each shown tool group, in its hue, opens that group. None for a read-only profile; off by default. (Its Ukrainian and Polish "Tools" now come from craft-i18n.) |
| `free-pdf-sdk: give the UI profile features …` | Hosts need modes such as "annotations only" with every other option gone. `features.rs` puts every registered command, tool group, catalogue entry, document edit and annotation kind in one of 34 features (exhaustive matches plus a test, so an upstream addition must be placed). `UiProfile::features` (None = the app as it ships) drives `allows_command`, `allows_edit_in` (an edit of an existing annotation counts as that annotation's kind), group and panel visibility; undo/redo keep a log of the features each step used. |
| `free-pdf-sdk: hide what the profile refuses in …` (six commits: menus and chrome; dialogs and workspaces; canvas, forms and links; tools panel and page/content editing; comments, Fill & Sign, measurement and stamps; review fixes) | pdfcraft draws many options directly (menus, context menus, panel buttons, dialogs, quick bar, keyboard paths) and greys rather than hides. These commits gate each surface on the profile so a refused option is hidden and its action refused, leaving the default profile unchanged. |
| `free-pdf-sdk: close the remaining profile gate gaps` | Review follow-ups: per-tab Properties gating, approval vs certify signing, same-frame profile changes, snapping, legacy flags for no-document commands. |
| `free-pdf-sdk: gate the last command-level profile paths` | Review follow-ups: the notice bar's Security settings follows `protect.properties`, an empty signature field offers signing only with `sign.digital`, Certify (invisible signature) hides with `sign.certify`, and Reading options and the Primary Language fix need `file.properties`. |
| `free-pdf-sdk: let a brand leave out About's project credits` | About always had Contributors and Models tabs (pdfcraft's GitHub contributors and the AI models behind its commits), drawn inside the dialog. `Brand::credits` (default on) leaves them out; the SDK turns it off, so About shows only its own tab. Attribution stays in NOTICE and third-party/. |
| `free-pdf-sdk: hide what the profile refuses in upstream's new views, menus and keys` | Upstream added ways in: the expanded All tools view and its search, the Comments panel's Flatten comments, the arrow keys moving a comment, the Pages panel's Page tools menu, and Edit reading a scanned page automatically. Each follows the profile (shown groups and entries, `comment.flatten`, the comment's kind, each tool's command and feature, `ocr.recognize`). |
| `free-pdf-sdk: gate and test what pdfcraft 0.16 to 0.18 added` | Closes what a review of the 0.18 rebase found (pinning a tool and customizing the hotbar are preferences; a refused `quick fill-*` control request leaves the remembered Fill & Sign tool alone) and tests the gates. The rebase onto pdfcraft 0.18 carried the profile gates over to what upstream added or reworked (the hotbar, the page and picture right-click menus, Home's pinned tools, the card-based Preferences, clipboard and Alt+arrow keys, form-field hit testing, the rail's dock button); each gate sits in the commit it belongs to, and this commit tests them. |
| `free-pdf-sdk: gate and test what pdfcraft added after 0.18.1` | Upstream added ways in that no gate knew: split view (the tab menu, a tab dropped on the page area), copying and pasting comments (Cmd+C/Cmd+V and pasted XFDF, which also needs every pasted kind's feature), comment pop-up windows, locking Fill & Sign marks into the page, the snapshot's Print area and Save as image, a portfolio opening its initial document (`/D`) in a tab, the quick bar's Crop button, plain-text web addresses as links, custom calculation scripts, and new dialogs. Each now follows its command or feature (split view and portfolio tabs are the app's, so never in the SDK; locking is flattening; text links follow `external_links`; calculation scripts are JavaScript). Tests cover split view, comment copy and paste with the pasted kinds, `comments_only`, portfolio tabs and the Crop button. |
| `free-pdf-sdk: gate and test what pdfcraft 0.19 to 0.21 added` | Upstream added more ways in: a link whose action is JavaScript, a script's Save As (now through `save_view`) and `app.openDoc`, a picture for the exact image field clicked (applied to its document directly), the selection bar's Add comment (now a highlight carrying the note) and the arrow keys moving every selected comment. Each now follows its feature or command (JavaScript; `file.save_as`; tabs and File > Open, as GoToR links; formFill, and the profile's undo log; `comment.highlight`; each comment's kind). Extract and Split have their own document permission (`Needs::PageExtraction`), which the locked modes still count as a page change. Page actions, timers and the document's Open, Will Save and Will Print actions run only while the engine's JavaScript is on, which the profile keeps off without the feature. Tests cover each, and Ctrl+M for the Comments panel. |
| `free-pdf-sdk: fix review findings from the update to pdfcraft 0.21` | Fixes in older gates that a review of the 0.21 update found: the default profile again changes nothing (Home's Recommended tools heading with every tool pinned, an unreadable paste, the order of cutting pages and adding a bookmark), a push button's Hide action (no script) is form filling, not JavaScript, steps the engine takes outside `apply_edit` (Lock, Detect fields, OCR, Mark differences, the camera clean-up) go into the profile's undo log (`log_engine_steps`), and dragging a mixed selection leaves a comment of a refused kind in place. |
| `free-pdf-sdk: place the catalog's own commands under features` | pdfcraft 0.22 and 0.23 run more buttons, panel rows and menu items as catalog commands with no registry entry (the title bar's theme button, the Bookmarks options menu, Fit to height, the rail's fit toggle and side, All tools' expand and collapse, Select all, Quit…). An id with no feature fails closed under a profile that lists features, so every SDK mode lost them. Each now has the feature of what it does (a test checks every catalog command is placed), Cut, Paste and Delete show as their menu items do, and the refusals of the catalog's own commands are judged in one place before they run. A test checks that a profile allowing every feature shows what pdfcraft ships. |
| `free-pdf-sdk: keep the last notice's text for an embedding host` | pdfcraft 0.23 posts its notices to the framework's notice center, and the old public `toast` (which `host.rs` read to say why an edit was refused) is gone. `PdfCraftApp::last_notice` keeps the text of the last notice posted; the host clears it, asks, and reads it. The app itself never reads it. |
| `free-pdf-sdk: gate and test what pdfcraft 0.22 and 0.23 added` | Upstream added ways in that no gate knew: scripts that add or show pages from templates, the Delete pages question, the tab group editor and renaming a tab's file, and buttons and rows that run catalog commands with no registry state (the rail's dock side, All tools' Expand, Collapse and Back, the fit toggle, Home's unpin, the Layers panel's reset). Each now follows its command or feature. The new palette lists only what the menus and the shown tool groups list, so while Prepare a form doesn't show (the SDK's `fill` and `sign` modes) Edit lists Import and Export form data after Clear form. Template pages are applied inside the engine's own Run JavaScript step, out of `apply_edit`'s reach, so this patch also touches `pdfcraft-engine`: `Session::set_script_pages` (on by default, as pdfcraft ships), which the UI turns off while the profile refuses page changes. A profile that refuses Preferences keeps the panel layout as a locked one does (`UiProfile::locks_layout`): pdfcraft 0.23's dock lets panels be dragged, floated and docked on the other side, and the layout's reset belongs to Preferences. Under a white-label brand the shortcuts list leaves out the community links and Preferences > Appearance offers a Display theme row instead of chips naming the ArtCraft theme. |
| `free-pdf-sdk: fix review findings from the update to pdfcraft 0.23` | Fixes from the review of the 0.23 update: steps that scripts and Enhance Scanned File take outside `apply_edit` go into the profile's undo log, counted by the engine (`Document::steps_taken`, which still counts once the undo history is full), and `PdfCraftApp::run_document_actions` is public, so `host.rs`'s `save` runs the Will Save scripts through it; Field Properties writes no script without JavaScript; a locked layout keeps the Tools panel's side in Preferences; `ui.open`, `ui.dock.reset` and the theme switches follow the profile; a document's waiting link and Full Screen questions follow a profile change; the browser's print fallback needs Download; an empty signature field shows no Sign tab where signing is refused; importing comment or form data needs the features of what the file holds, comments for its comments and form filling for its field values (`features::import_features`; a file the engine's import reads as an XFA form's data counts as field values, through `pdfcraft_engine::reads_as_xfa_data`); Compare's Mark as comments needs comments and markup; the OCR review, which stays open across a profile change, accepts nothing once the profile refuses Ocr. |
| `free-pdf-sdk: let a host download exports on the web` | pdfcraft 0.23's browser file service (craft-libs `BrowserFiles`) shows no Save picker and answers every Save pick as unavailable, so the exports that ask where to save (Export to Word, PowerPoint, HTML and RTF, Export comments and form data, Export measurements, the snapshot's Save as image, Reduce file size, Optimize PDF) save nothing in the web build. `PdfCraftApp::save_picks_download` (off by default, as pdfcraft ships) has `pick_file` take that answer as the request's suggested name, which each of them writes through the file service, so the browser downloads the file; Save as image writes through the service instead of to a path (which a file service wrapped from outside couldn't change), and an optimized copy the browser refuses is reported once instead of asked for again. A desktop file service is asked as before. `fps-viewer` turns it on. |
| `free-pdf-sdk: let a host turn off the leave prompt` | The web build makes the browser ask "Leave site?" while work is unsaved: `PdfCraftApp`'s own logic feeds craft's `quit::web::hold_leave` every frame, so after `importXfdf`, until `save()`, the host page could not be left without that question. From outside, `fps-viewer` could only overwrite craft's flag after every frame. `PdfCraftApp::leave_prompt` (on by default, as pdfcraft ships) lets an embedding host turn it off; `fps-viewer` does, so the host decides with `isDirty` and `dirtyChanged`, as before. |
| `free-pdf-sdk: gate and test what pdfcraft added after 0.23.2` | Upstream added Scale pages, Duplicate & insert before, Bates numbering over several files, a command per side panel (`view.panel.*`), the Properties panel and page controls that can sit above the document. Each is placed under the feature of what it does (page organization, content editing, preferences; numbering files needs the app, as it opens files), a panel's command follows the panel, and the controls move only where the profile lets the rail move. |
| `free-pdf-sdk: fix review findings from the update to upstream e3bdf0c4` | Fixes from the review of this update: the check on a Save picker answered after a profile change knows upstream's new answer (`Picked::Saved`), saving a picture needs `edit.copy` whoever asks (on the web too), a closed signature row still says that it opens, a typing step taken back before a format leaves the profile's undo log, `comments_only` takes the new measurement-group and marked-text edits, and the Properties panel's buttons, the picture menu's Properties row, the Duplicate rows, the rail's Full screen button, the script notice's console button, the shared-scale question and links into attached files follow the profile. |

Everything else the API needs is reachable from outside (`fps-viewer` wraps `PdfCraftApp` in its
own `eframe::App` and runs requests between frames):

| Need | How |
|---|---|
| open bytes, user password | `open_bytes`, `password_prompt` + `submit_password` |
| owner unlock, permissions | `session.unlock`, `Document::allows_*`, `can_unlock` |
| XFDF import | `apply_edit(Edit::ImportData)`, after checking the XFDF holds comments only |
| XFDF export, listing | `session.export_data(DataFormat::Xfdf)`, parsed by `fps-core::xfdf`; `pdfcraft-xfdf` directly when the document doesn't allow copying, which `export_data` needs |
| delete all | `apply_edit(DeleteAnnotation)` one top-level comment at a time, positions re-read after each (pdfcraft also removes replies and pop-ups, which shifts positions); locked comments are unlocked in the same step |
| author override | `comment_prefs.author`, set after settings are restored and after each load |
| theme, locale, page, zoom | `set_theme_preference`, `set_option("language"|"page"|"zoom")`, the page view's `fit` (`DocView::view`) |
| dirty, change events | `first_dirty()`, `Document::edit_generation()` + a comments fingerprint |
| UI Save button | `host_save` → event `saveRequested` (never a download) |
| document loaded / error | the result of `open_bytes`, polled until the document is active |
| links open in a new tab with no handle on the page | after `PdfCraftApp`'s `logic` and `ui`, the pass's new-tab `OutputCommand::OpenUrl` commands are taken out and opened with `noopener,noreferrer` (`craft::platform::open::open_external`); eframe's web runner would open them with a bare `window.open(url, "_blank")` |

## The RPC protocol (version 1)

All messages are plain objects sent with `postMessage`:

```ts
{ fps: 1, ch: "<channel id>", kind: "hello" | "req" | "res" | "evt", ... }
```

| kind | direction | fields |
|---|---|---|
| `hello` | viewer → host | `info: { sdk, pdfcraftRev, protocol }`, once the viewer listens |
| `req` | host → viewer | `id: uint32`, `method: string`, `params: object` (binary in `params.data`, transferred), `deadline?: number` (ms since the epoch; the viewer answers `BUSY` instead of running a request whose deadline has passed) |
| `res` | viewer → host | `id`, `ok: true, result` or `ok: false, error: { code, message }` (binary results are a transferred `Uint8Array`) |
| `evt` | viewer → host | `name`, `data` |

**Channel.** The wrapper generates a 128-bit random channel id and opens the iframe at
`viewer/index.html#ch=<id>`. Every message carries it; each side drops messages for other
channels, so several viewers on one page never cross.

**Origin and source checks.**

* Viewer: accepts a message only if `event.origin === location.origin`, `event.source ===
  window.parent`, `ch` matches and `kind === "req"`. It posts only to `window.parent` with its own
  origin as the target origin.
* Wrapper: accepts a message only if `event.origin` is the SDK's origin, `event.source ===
  iframe.contentWindow` and `ch` matches. It refuses a `baseUrl` on another origin.

**Versioning.** `fps` is the protocol version. A request with another version gets
`UNSUPPORTED_PROTOCOL`; the wrapper warns when the viewer's SDK version differs from its own.
Additive changes (new methods, new optional params, new result fields) keep version 1.

**Validation.** Every request is untrusted. `fps-core::protocol::parse_request` checks each
parameter's type, size and range (names ≤ 512 chars, author ≤ 200, password ≤ 1024, XFDF ≤ 32 MiB,
PDF ≤ 512 MiB, `page` ≥ 1, zoom 10–6400 %, element ids from the documented list) and never panics.
XFDF is parsed without DTDs and with a nesting limit.

**Flow control.** Requests queue in the viewer and run between frames, in order; at most 256
wait at a time (more are answered `BUSY`). The wrapper's timeout is the request's deadline, so a
request the wrapper gave up on (frames stall in background tabs) is never run later.

**Methods.** `configure`, `load`, `unlock`, `getPermissions`, `importXfdf`, `exportXfdf`,
`getAnnotations`, `deleteAllAnnotations`, `setAuthor`, `setTheme`, `setMode`,
`setDisabledElements`, `setLocale`, `getPageCount`, `goToPage`, `setZoom`, `isDirty`, `save`,
`version`. Requests run in order, between frames; `load` replies once the document is open.

**Events.** `documentLoaded {pageCount, permissions}`, `documentError {code, message}`,
`annotationsChanged {count}`, `dirtyChanged {dirty}`, `error {code, message}`,
`saveRequested {name, saveAs, data}`. The wrapper adds `ready` after `configure`.

**Errors.** `BAD_REQUEST`, `UNKNOWN_METHOD`, `UNSUPPORTED_PROTOCOL`, `NOT_READY`, `NO_DOCUMENT`,
`LOAD_FAILED`, `NEEDS_PASSWORD`, `WRONG_PASSWORD`, `NOT_PERMITTED`, `READ_ONLY`, `XFDF_INVALID`,
`TOO_LARGE`, `BUSY`, `INTERNAL`; the wrapper adds `TIMEOUT`, `DESTROYED`, `FETCH_FAILED`. The
wrapper rejects with `FreePdfError { code, message }`.

## Modes

* **view**: read-only. The API refuses `importXfdf` and `deleteAllAnnotations` with `READ_ONLY`;
  the UI profile hides every editing command and tool and refuses every edit, undo, redo and save
  in pdfcraft itself.
* **annotate**: comments (notes, free text, callouts, markup), shapes, ink, replies, Fill & Sign
  (drawn and typed signatures) and measurement. Page, content, form and security changes are
  hidden and refused.

## XFDF compatibility

* Import goes through pdfcraft's XFDF reader (`pdfcraft-xfdf`), which maps `title` to the author
  and reads 0-based `page`, `name`, `inreplyto`, colours, ink, vertices, callouts and pop-ups.
* Export is pdfcraft's XFDF writer: author in `title`. The SDK's annotation list is read back
  from that export, so `getAnnotations()` counts exactly what `exportXfdf()` stores: top-level
  comments, with replies nested. `xfdf.includes("<annots")` is not a test for comments (pdfcraft
  always writes `<annots>`).
* Known losses are listed in the site's Annotations and XFDF page.

## Security notes

* The viewer never downloads, prints or opens files on its own when those elements are disabled;
  the UI Save hands bytes to the host.
* Passwords travel only over the same-origin channel and are not stored.
* No `eval`, no remote code: the iframe loads only the SDK's own hashed files.

## Build

`scripts/build.ps1`: `cargo build -p fps-viewer --target wasm32-unknown-unknown --release` →
`wasm-bindgen --target web` (the CLI version must match `Cargo.lock`) → `wasm-opt -Oz` →
content-hashed names → `viewer/index.html` → `tsc` → licences, notices, `version.json` →
`dist/free-pdf-sdk-<version>/`. See docs/integration.md for hosting.
