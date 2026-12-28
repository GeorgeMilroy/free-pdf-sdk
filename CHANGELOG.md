# Changelog

All notable changes to Free PDF SDK are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project uses
[Semantic Versioning](https://semver.org/spec/v2.0.0.html): the JavaScript API and the
postMessage protocol are the public surface.

## [Unreleased]

## [0.2.10] - 2026-12-28

pdfcraft updated from 0.23.2 to upstream's current development version. No change to the
JavaScript API or the postMessage protocol.

### Fixed

- Text can be copied and searched: in 0.2.9 Select all and Copy copied nothing, and the find bar
  stayed at "Searching…" without finding a match (`copy` and `search` features).
- Signing with a photo of a signature: the signature pad's Scan tab stayed empty in the browser
  (`fillSign` feature).
- Text in form fields and boxes being edited is no longer lost or applied twice when the page
  scrolls away, another tool or page is chosen, a script resets the form or the document is
  saved; a page change in the middle of typing keeps the text with its own field.
- Forms: comb fields follow their alignment, a push button takes the focus on a click and with
  Tab, the page scrolls under a focused check box, radio button or list, a value longer than its
  field shows from its start, changing a field's alignment in Field Properties also changes a
  widget that set its own, and moving a field without a parent keeps what it inherits.
- Forms: flattening keeps the fields of other pages and hidden fields it leaves in place, and
  deleting pages keeps a field that another page still shows and drops the bookmarks of the
  deleted pages.
- Form scripts (`javascript` feature): a field's mouse, focus and close actions run in order,
  messages keep their title, icon and buttons and are all shown, a value a script assigns goes
  through the field's Format script, and a script that fails says so in one notice.
- XFA forms: times and dates keep and show their display pattern, scripts reach fields with
  accented names and the nearest instance of a repeating section, fields that can't be typed in
  show their data, Thai text no longer shows as "?", bookmarks follow their pages when the form
  is laid out again, and many FormCalc functions treat empty values and dates as Acrobat does.
- Rendering: more fonts with numbered or Mac Roman glyph names draw the right letters,
  and a callout's leader line past its box is drawn.
- Text: copied and searched text comes from the page as displayed, replacement text that spans
  several lines is used for all of them, and separate paragraphs or text in different clipping
  shapes are no longer joined.
- Edit text (`editContent` feature): moving a paragraph takes its clipping with it; wrapped,
  slanted, right-aligned and right-to-left lines keep their place and size; Bold and Italic keep
  the selected word selected; a change that can't be made leaves the paragraph as it was; and
  added text keeps its place after its page is rotated or cropped.
- Headers and footers: Update changes only the header or footer chosen, and removing Bates
  numbers leaves the other headers (`editContent` feature).
- Comments: moving a comment works when the file stores its position indirectly, a fill chosen in
  Comment Properties takes its opacity in the same dialog, a callout's box no longer shrinks with
  its font size, circular text boxes fit their text, and the eraser leaves the parts of a drawing
  it doesn't touch.
- `getAnnotations()` lists a reply under the comment it names on its own page, for files whose
  comments are numbered anew on each page.
- The find bar's up and down arrows step through the matches; clicking them did nothing
  (`search` feature).
- Measurement: scales and lengths on pages with a larger unit size (UserUnit) are right, and
  millimetre scales stay exact (`measurement` feature).
- Redaction (`redaction` feature): Apply also checks narrow marks, faint paint, vertical text and
  Type 3 fonts under a mark, refuses instead of leaving ink behind, removes page thumbnails and
  the metadata of partly redacted pictures, and no longer refuses drawings with labels all over
  the page. Sanitize clears actions of form controls that no page reaches.
- Accessibility: auto-tagging accepts pages edited with Edit text and refuses pages whose tags it
  would break, and links on a page are Tab stops that Enter follows.
- Optimize PDF and Reduce file size refuse a copy that doesn't open again, resized pictures keep
  their own transparency, and pictures whose size is stored indirectly are handled (`download`
  feature).
- Pages: page boxes, page label styles, transitions and separations survive page changes, and a
  page change is refused on a damaged file that shows other pages than it would change (`pages`
  feature).
- Two-page view turns by whole spreads again after End, Previous view returns to the exact
  scroll position, and the page box accepts a number past the end (it goes to the last page) and
  says when nothing matches.
- Menus, long result lists, tool lists and dialogs scroll in short viewers instead of being cut
  off, and the pages stay usable when panels fill a small viewer.
- Security advisory in a dependency: serde_json (RUSTSEC-2026-0650).

### Added

- Hebrew (`he`), right to left: the interface is now in 37 languages.
- **Properties** panel: the selected picture's position, size, opacity and turn, with Replace
  image and Save image as (`editContent` feature).
- Organize pages ▸ **Scale pages…** fits or fills the pages' content to a new size, and a page's
  menu can insert its duplicate before as well as after it (`pages` feature).
- Edit text: **Superscript** and **Subscript** raise or lower any selected text; before, only
  characters with a Unicode superscript or subscript form changed (`editContent` feature).
- Ctrl+F with text selected searches for that text (`search` feature).
- Print ▸ **Print colours as black** prints pages as pure black and white pictures (`print`
  feature).
- Prepare a form: copy and paste the selected fields, drag or nudge several at once as one undo
  step, and **Copy into Grid…** (`formDesign` feature).
- The text a highlight, underline, strikethrough or squiggly line marks can be changed after it is
  made (`markup` feature), and copied comments pasted on another page land where they were.
- The page and zoom controls can sit in a bar above the document instead of in the rail
  (`preferences` feature), and they have a **Full screen** button.
- Preferences: leave the bottom of each page (footers) out of text selection, show the art, trim
  and bleed boxes, and hide the validation marks over signatures (`preferences` feature).
- A notice names what could not be drawn on a page.

### Changed

- Reduce file size asks for the image quality first, Screen / email or Print, and remembers it
  (`download` feature).
- The default floating toolbar has Undo and Redo.
- The File and Edit menus are ordered in Acrobat's sections.
- Exporting comments or form data from the viewer's menus needs the document's permission to
  copy. `exportXfdf()` and `getAnnotations()` still work on a document that doesn't allow copying.
- Importing from the viewer's menus no longer needs the permission to change the document:
  permission to fill in forms is enough for form data, and permission to comment for comments.
  `importXfdf()` still needs the permission to change it.
- Drawing a rectangle with the Crop tool opens Set Page Boxes with its margins filled in instead of
  cropping at once (`pages` feature).
- Escape goes back to the Select tool.
- The viewer's `.wasm` is 25.7 MB with Brotli (was 22.7 MB) and 40.5 MB with gzip (was 36.0 MB).

Based on pdfcraft upstream commit `e3bdf0c4` (its version reads 0.23.1; it holds the fixes of
0.23.2).

## [0.2.9] - 2026-12-04

pdfcraft updated from 0.21.1 to 0.23.2. No change to the JavaScript API or the postMessage
protocol.

### Fixed

- The viewer now reads the browser's clock and time zone. Comments made or changed in the
  viewer are dated (in the Comments panel, and `date` in `getAnnotations()` and `exportXfdf()`;
  a new comment had none), the Fill & Sign date is today instead of 1 January 1970, dynamic and
  custom stamps show the current date and time, and saving records the document's modification
  date.
- Rendering: more embedded TrueType fonts draw the right letters (accented ones among them)
  instead of blanks or wrong glyphs, and Czech č, ě, ň, ř and other accented letters in an
  Arial or Times New Roman font the PDF doesn't embed are built from the letter and its accent.
- Rendering: a gradient used as a fill pattern covers the whole area, in place, at every zoom,
  XFA lines with no width or no height are drawn vertical or horizontal instead of diagonal,
  and a 16-bit image whose data ends a byte short draws instead of stopping the viewer.
- Opening and saving: a file protected by a password with accented or other non-ASCII letters,
  as some tools encode it, opens for editing instead of read-only; saving a damaged file that
  was repaired on opening no longer loses page content it displayed (files that hold two
  versions of an object); and a layer hidden in the Layers panel stays hidden after a save that
  rewrites the whole file (after deleting pages, applying redactions or changing security,
  `save()` included), and through undo and redo after it.
- Text: in copied and found text, a letter a page draws twice at the same spot comes out once,
  even when the second copy comes much later (as at a column's edge), spaces painted over a
  number no longer split it, words beside a large letter or digit keep their spaces, and
  Chinese or Japanese labels spread out by letter spacing have no spaces between their
  characters, while Korean keeps its word gaps.
- Forms: text a field's font can't draw (Greek, Cyrillic or accented Latin in a Helvetica
  field) is drawn with the bundled Inter font instead of "?", and month names in a date stay in
  the chosen date language instead of falling back to English.
- Form data: an import the form refuses entirely (a choice its list doesn't offer) fails with a
  message and leaves the document and undo history alone instead of reporting success, a partly
  refused import still applies the rest, and tab-delimited export puts an apostrophe before
  formula-like values, as CSV already did (import takes it off again).
- Prepare a form: detected check boxes are named after the nearest label on either side, so in
  "Mr [ ] Mrs [ ]" both boxes are named right, and detection no longer stalls on a page with
  thousands of drawn boxes; it looks at the first 2,000 (`formDesign` feature).
- Prepare a form: without the `javascript` feature (as in the `edit` and `full` modes),
  Field Properties' Actions tab no longer offers Run a JavaScript or edits a field's scripts;
  the scripts a field has still show and can be deleted (`formDesign` feature).
- Flattening form fields also takes them out of the calculation order, and a form left with no
  signature field no longer claims to hold signatures (`flatten` feature).
- XFA forms lay out more as Acrobat does: a section that asks for a named page layout gets it,
  also when it overflows; a repeating section keeps its minimum number of rows whatever the
  data holds; a negative first-line indent hangs; date fields show their display pattern and
  take dates typed in their edit pattern; and a form saved with its pages drawn but marked as
  needing dynamic rendering is laid out so its fields can be filled (unless it is signed).
- XFA form scripts (`javascript` feature): check boxes and radio buttons run their click
  scripts when a click changes them, ready events run in Acrobat's order and again after a new
  layout, and a form its scripts lay out again shows its rebuilt pages and fields.
- With the `javascript` feature on, Undo takes back what a form's scripts changed (a button's
  or a link's script, page and document actions, and the Will Save script `save()` runs)
  instead of saying "Not allowed".
- Edit text (`editContent` feature): changed text in a scanned PDF that another program made
  searchable (OCR) is drawn in a real font instead of as solid boxes; a much larger heading, a
  row in another font family or text in a coloured box is no longer merged into the paragraph
  beside it; and double-clicking a one-letter word such as "a" selects only that word.
- Edit a PDF: vector artwork whose bounding box names its corners in an unusual order can be
  selected; deleting or replacing a picture also unlinks it from the page, so a copy saved with
  Save As no longer carries it when nothing else uses it; and Bring to front or Send to back on
  a picture already there says so instead of recording a change.
- Watermarks, backgrounds and custom stamps made from a page of another PDF use only the area
  that page shows, so artwork outside its crop box no longer comes in or changes the fit.
- Redaction: applying marks removes a picture whose type the file gives indirectly (it stayed
  in the saved file under the black box) and other embedded content it can't classify under a
  mark, an imported redaction mark grows to cover everything it will remove, and the email
  search takes all of an address with an apostrophe (o'brien@example.com).
- Redaction: Apply stops without changing anything when a comment, link or field on a page
  being redacted has a position that can't be read, and names the page and annotation (it could
  stay in the redacted file); a page refused because its content can't be read safely is named
  too, also by Remove hidden information.
- Signatures (`signaturePanel` feature): a signature's signer, reason and date are read from
  the version that was signed, and later changes are judged against that version, so an update
  can't alter them or hide a change that isn't allowed. A signature shows as Invalid when a
  field it locks was changed after signing, or when a later update slips in page content the
  file's cross-reference table doesn't list; a lock it can't read leaves it Unknown. A
  certified document that allows no changes shows its certification as Invalid when a signature
  field is added or signed later (a document timestamp is still allowed).
- Signatures: embedded revocation (OCSP) answers that carry their responder's certificate the
  standard way are now read, so a signer they show as revoked makes the signature Invalid. A
  new field that reuses a signed field's name isn't taken for that signature, and a signed XFA
  form no longer shows as changed since signing just because it was opened.
- An empty signature field no longer shows a Sign tab. Without the `digitalSignatures` feature
  (as in `fill` and `edit`) it did nothing when clicked, and in `sign` and `full` it began
  signing with a digital ID, which is no longer offered (see Changed).
- Accessibility: marking a figure as decorative, or a tag as an artifact, changes nothing and
  says why when the tag's content sits in a form object, an annotation or another page, or its
  parent can't be found; it could change the wrong content or only part of it.
- Pages: Set page boxes crops the margin you type on a page with a larger unit size (UserUnit)
  instead of multiplying it, and shows such pages' margins in real units; inserting pages from
  another PDF also brings its attached files, renaming any whose name is taken.
- Bookmarks made from text styles open at the top of the heading on turned pages, and a heading
  over several lines there is read in the order it is shown (`bookmarks` feature).
- Export: RTF keeps pictures (turned as on the page), each page's size, Heading 1 and 2 styles,
  the title and line breaks inside paragraphs and table cells, its table columns sit where they
  belong (they were one left margin too far right), and tables that touch stay apart.
- Export: Word and PowerPoint store a picture that appears many times only once, so files are
  smaller; in Word and RTF a picture taller than the page is scaled to fit between the margins;
  and HTML export stops embedding pictures at its size limit instead of growing without bound.
- Comments: with a comment selected, the menu bar's Edit ▸ Copy copies it and Edit ▸ Paste
  pastes copied comments, as Ctrl+C and Ctrl+V already did; both were greyed out.
- Printing in the browser: when the browser can't print a document, the viewer says so and no
  longer downloads a copy of the PDF (`<name> (print).pdf`) in its place in modes without the
  `download` feature (all but `edit` and `full`).
- `dirtyChanged` also fires when `load()` replaces a document that had unsaved changes, before
  `load()` resolves. A page that kept the last `dirtyChanged` value went on warning about the
  old document's changes.
- Security advisories in dependencies: url 2.5.9 (RUSTSEC-2026-0592) and curve25519-dalek 5.1.0
  (RUSTSEC-2026-0620).

### Added

- View ▸ Show/Hide ▸ **Rulers**: rulers along the top and left of the pages, measured from the
  top-left corner of the page under the pointer in the units chosen in Preferences, with marks
  that follow the pointer. The choice is remembered.
- Edit text: a line break you add starts a new paragraph, set apart by half the font size
  unless the Format text panel's paragraph spacing field (shown as planned before) sets another
  gap, and justified text no longer stretches a paragraph's last line (`editContent` feature).
- Add text takes Greek, Cyrillic and Latin letters outside the Western European set (such as ř
  and ő) in its standard fonts, drawn with the bundled Inter font and kept in the saved PDF;
  they were refused (`editContent` feature).
- Protect using password ▸ Advanced Options can set an open password and a permissions password
  together: one opens the file, the other changes its restrictions (`security` feature).
- Auto-tag marks running headers, footers and page numbers that repeat at the top or bottom of
  the pages as page decoration (artifacts), so screen readers skip them (`accessibility`
  feature).
- Form buttons that add a page from one of the form's page templates, or show or hide a
  template page, now work (`javascript` and `pages` features).
- Edit ▸ **Import form data…** and **Export form data…** in the `fill` and `sign` modes, after
  Clear form and in the command palette: import a form's field values from a data file (XFDF,
  FDF, XML, CSV or text) or export them. In 0.2.8 only the command palette listed them, and
  importing didn't work in the browser (`formFill` feature).
- The Compress a PDF tools include **Audit space usage**, which shows how much of the file each
  kind of content takes; it was only in Document Properties and the PDF Optimizer (`download`
  feature).
- Preferences ▸ Interface size also offers 110% and 115% (`preferences` feature).

### Changed

- pdfcraft's interface now runs on a new UI framework. It is meant to look and work as before,
  but some menus, toolbars and dialogs differ in small details.
- Panels can again be dragged into floating windows or docked elsewhere, such as on the other
  side; View ▸ Reset side panels puts them back. With `ui.lockLayout` on, or the `preferences`
  feature off, the panels and the floating tool bar stay where they are and panel headers have
  no close button; the rail and the View menu still open and close panels.
- Signing and certifying with a digital ID are no longer offered (the `sign` and `full` modes,
  or any configuration with `digitalSignatures` on): Sign ▸ Digitally sign and the two Certify
  commands, the Use a certificate tools, an empty signature field's Sign tab and the Signatures
  panel's Sign this field… are gone. They never completed in the browser, where no digital ID
  could be created or imported and the signed copy could not be saved. The `digitalSignatures`
  feature now covers only trusting and exporting signers' certificates in the Signatures panel;
  validating signatures there works as before. As in the other modes, a signature field no
  longer takes a click, so a signed one no longer opens the Signatures panel (Sign ▸ Signatures
  panel and the rail still do).
- Preferences start over once after the update. The viewer now keeps them, with saved Fill &
  Sign signatures and initials, custom stamps and comment tool styles, in the localStorage item
  `<storage_key>/config.toml` (`free-pdf-sdk/config.toml` by default, the previous copy in
  `free-pdf-sdk/config.toml.bak`), and doesn't read the `free-pdf-sdk` item 0.2.8 saved.
  If something other than the viewer leaves `<storage_key>/config.toml` unreadable, the viewer
  moves it aside unchanged to `<storage_key>/config.aside-<n>.toml` and doesn't delete the copy.
  White-label builds: `storage_key` in `brand/brand.toml` must be one name without `/`, or the
  build stops (with a `/` the viewer would share its settings with other apps on the origin).
- Full screen mode (View menu, Ctrl+L) shows one page at a time filling the viewer edge to
  edge, without margins, page shadow or the notice bar above the pages, and Esc closes the find
  bar before it leaves full screen. Preferences can keep the usual page display (such as
  continuous scrolling) in full screen, and let only Ctrl+L leave it, as for a kiosk
  (`preferences` feature).
- With continuous scrolling off, the scroll bar spans the whole document: dragging it turns
  from page to page (or spread to spread) and moves through a page taller than the view.
- The Print dialog puts its settings and page preview in two columns that fit its width, so the
  preview stays in view in a narrow viewer; long translated settings scroll in their column,
  and right-to-left languages put the preview on the left (`print` feature).
- The bar over selected text shows icons (Add comment, Highlight, Underline, Strikethrough,
  Replace text, Copy) instead of words, sits where the selection ends, and stays hidden while a
  comment is typed.
- Freehand highlight has an icon of its own, and the Comments panel lists freehand highlights
  as such instead of as drawings (`markup` feature).
- Deleting pages (from the Pages panel or its Delete key, a page's right-click menu or Delete
  pages) asks for confirmation first (`pages` feature).
- Importing a data file needs the feature of what the file holds: `formFill` for field values
  and `comments` for comments. In the `review` and `annotate` modes Import comments… refuses a
  file that holds form field values ("Not allowed") instead of filling the fields in, and in
  the `fill` and `sign` modes Import form data… refuses one that also holds comments. An XFDF
  file that pdfcraft would read as an XFA form's data, as it can when a long prolog (for
  example more than 100 comments) comes before the `<xfdf>` element, counts as field values
  too, and `importXfdf` refuses it with `XFDF_INVALID` whatever the document.
- White-label builds: exported Word and RTF files name PdfCraft as the program that made them
  (Word's document properties, RTF's generator), and PowerPoint files name craft-pptx; before,
  none named a program (`export` feature).
- Export form data on an XFA form downloads the form's data as XML (`<name>.xml`), as Acrobat
  exports it, instead of XFDF (`formFill` feature).
- The viewer's `.wasm` is 22.7 MB with Brotli (was 14.9 MB) and 36.0 MB with gzip (was 22.9 MB),
  most of it pdfcraft's new UI framework. On a slow connection the first visit takes longer, and
  `init` still waits 30 seconds for the viewer to start.

Based on pdfcraft 0.23.2, upstream commit `1955e563`.

## [0.2.8] - 2026-11-17

pdfcraft updated from 0.18.1 to 0.21.1. No change to the JavaScript API or the postMessage
protocol.

### Fixed

- Rendering: a JPEG 2000 picture on a turned page draws instead of breaking the page, a JPEG
  2000 image that claims more than 268 million pixels is refused, and an RGB colour inside an
  isolated CMYK transparency group blends as CMYK ink.
- Opening damaged files: a stray sign in a dictionary or array, oversized object streams and
  very long cross-reference chains are read with limits instead of failing, and an edit no
  longer leaves other parts of the document reading stale objects.
- Forms: a read-only radio button can't be picked, deleting a field also removes the parent
  fields it leaves empty, password fields are always cleared before saving, and filling a form
  with many fields is faster.
- Redaction: a stroked line is removed by the area its stroke paints, content in layers is
  judged as viewers show it, marks written in less common ways are applied too, and a page whose
  content can't be fully read is refused instead of being redacted in part.
- Comments: a note added to highlighted text stays anchored to it, and Insert text comments have
  an icon of their own.
- Measurement: compound units (feet and inches) and fractions in a document's measurement
  formats are read correctly.
- Export: JPEG pictures stored behind extra compression export, and RTF keeps empty pages.
- Refocusing the Find field selects the current query, so typing replaces it.
- Forms: a button that shows or hides fields (a PDF Hide action, no script) works with the
  `formFill` feature; it said "Not allowed" unless `javascript` was on.
- Undo works after Prepare a form detects fields and after locking Fill & Sign marks into the
  page; with any mode's feature set it said "Not allowed".
- Dragging several selected comments when one of them is a kind the configuration leaves out
  moves the others instead of refusing the whole move.
- White-label builds: the About dialog's link (`about_url`) opens in a new tab instead of
  replacing the viewer in its frame.

### Added

- Select text across pages: drag from one page into the next, then copy it or highlight,
  underline, strike out or mark it for redaction in one undo step (`copy`, `markup` and
  `redaction` features).
- A drag across a table's columns selects whole rows.
- Ctrl+M opens the Comments panel (not on macOS, where ⌘M minimizes the window), and the arrow
  keys move all the selected comments together; a comment of a kind the configuration leaves
  out stays where it is (`comments` feature).
- Bosnian (`bs`): the interface is now in 36 languages.
- Document JavaScript (`javascript` feature, still off unless you turn it on): a page's open and
  close actions and timers (such as LaTeX animations), JavaScript links, the document's Open,
  Will Save and Will Print actions, and fields' mouse and focus scripts run. `save()` runs the
  Will Save actions first, as the viewer's own Save does. Undo can't yet take back a change a
  document's script made (it says "Not allowed"), as was already so for buttons' scripts.
- Optimized copies store large black-and-white images and masks as one-bit images (`download`
  feature).
- Auto-tag tags headings by their size and weight instead of tagging every text block as a
  paragraph (`accessibility` feature).

### Changed

- A link to a web page opens in a new tab with `noopener` and `noreferrer`, so the opened page
  gets no handle on yours.
- Add comment on selected text now highlights the text and puts the comment on that highlight
  (`type: "highlight"` in `getAnnotations()` and XFDF, no longer a separate note). It follows the
  `markup` feature and `tool:highlight`: `markup: false` or `disabledElements: ["tool:highlight"]`
  leave it out, `tool:note` no longer does.
- Taking pages out of a protected file needs its permission to change pages and to copy:
  Extract pages and Split document are refused for a file that withholds either, unless its
  permissions password is given. Its pages as the source of Insert pages, Replace pages or a
  page paste are refused too, unless the file allows changing pages and the destination is
  under the very same protection. A read-only configuration (no editing feature on, as in
  `view` mode) still leaves Extract and Split out, as before.
- pdfcraft's new desktop features (opening Word, Excel and PowerPoint files through LibreOffice,
  Reveal in File Explorer, print colour management) are not part of the web viewer.
- The viewer now includes `jpeg-encoder`, whose JPEG code comes from libjpeg: "this software is
  based in part on the work of the Independent JPEG Group". `NOTICE` and `third-party/` (copied
  next to the viewer by `copy-viewer`) say so and hold the IJG terms; keep them when you deploy.
- The viewer's `.wasm` is 14.9 MB with Brotli (was 14.3 MB) and 22.9 MB with gzip (was 22.2 MB).

Based on pdfcraft 0.21.1, upstream commit `271e479c`.

## [0.2.7] - 2026-11-11

pdfcraft updated to its latest upstream changes (still 0.18.1). No change to the JavaScript API or
the postMessage protocol.

### Fixed

- Opening: a file whose last update has no `/Prev` opens with all its pages (and a repair note),
  a stream with no `endstream` after it is read by its `/Length` instead of the page drawing
  blank, a stream ending in `endstrea` no longer swallows the next object, a document that
  encrypts only its embedded files opens without a password, and a legacy encryption key longer
  than 128 bits is refused instead of stopping the viewer.
- Rendering: an isolated CMYK transparency group of any size blends in CMYK, a JBIG2 mask with a
  large symbol dictionary draws, a JBIG2 scan whose data starts with a file header draws instead
  of a white page, a fill-and-stroke operator knocks out as one shape, signed signature fields
  show their real validation state, and a page whose content was cut at the renderer's limits
  says so.
- Text: copied text keeps one line per baseline and reading order for turned lines, a justified
  line keeps one space between words, Find matches words split by soft hyphens, zero-width
  characters or a Chinese or Japanese line end, whole-word Find works in Chinese, Japanese and
  Thai, and the current match is centred.
- Forms: XFA forms with many repeated rows lay out in linear time and tab in their template's
  order, radio buttons sharing an on state are exclusive, a product of empty fields is 0,
  scripts that run on their own can no longer start printing, and ResetForm and Hide actions
  find the fields they name.
- Comments: a reply is no longer drawn on the page or flattened into it, review statuses show
  per reviewer, and Replace Text keeps its replacement on the caret.
- Editing: paragraph edits keep the spacing of the text they drop, a replaced line keeps its own
  font for the words it can show, paragraphs split at headings and blank lines, and a click away
  from a picture being cropped applies the crop.
- Keys pressed while a dialog or a menu is open no longer act on the page behind it (Delete under
  Keyboard shortcuts deleted the selected comment).
- Pages shorter than the viewer sit in its middle, End goes to the bottom of the last page, and
  changing the default page display in Preferences applies to the open document.
- Encrypted files: RC4 files with a 40- or 48-bit key (V4) open and save, and encryption keys
  are wiped from memory after use.

### Added

- Find and replace in Edit text mode: a Replace row in the Find box, with Replace all as one
  undo step (`editContent` feature).
- Copy and paste comments, also into another document, and select several comments to move,
  colour or delete them together (`comments` feature; each comment pasted or changed also needs
  its own kind's feature, so a paste holding a shape needs `shapes`).
- Comments: a double-click opens a comment's pop-up window, text boxes take a border colour and
  an oval or circle border of their own, and a shape's fill or a text box's text an opacity of
  its own (`comments` and `shapes` features).
- Cloudy rectangles, ovals and text boxes are drawn (`shapes` feature).
- Edit a PDF: pictures and text selected together are deleted, copied and pasted together
  (`editContent` feature).
- Prepare a form shows each field's tab-order number (`formDesign` feature).
- Web and email addresses written as plain page text open like links, unless
  `externalLinks` is off.
- F8 hides the toolbars, menu bar and panels (only those a document asks to hide, when it asks
  for some), and shows them again.

### Changed

- XFDF keeps comments' formatting both ways: rich text, default style, border width, style and
  dash pattern, cloudy borders, line leaders and captions, and the intent. `importXfdf` keeps an
  appearance stream it can read (a custom stamp keeps its artwork), and `exportXfdf` writes each
  stamp's appearance, so a document with large image stamps exports larger XFDF.
- `getAnnotations()` lists a reply to a comment that has no `/NM` under that comment (its id is
  then `pdfcraft-<page>-<index>`) instead of on its own, and `annotationsChanged` counts the same.
- Printing applies a layer's print state when the document sets one: a layer marked print-only
  prints while hidden on screen, and a no-plot layer stays off paper while shown.
- A document that asks to hide the toolbars, the menu bar or the panels (`HideToolbar`,
  `HideMenubar`, `HideWindowUI`) opens with them hidden, on top of the `ui` options, and says so;
  F8 brings them back.
- A PDF portfolio opens as itself, with its file list in the Attachments panel when that panel
  is on; pdfcraft's desktop app opens the portfolio's initial document (its `/D`) in a tab of its
  own, which the SDK leaves out.
- pdfcraft's new split view and print production tools (printer marks, hairlines, colour
  conversion) belong to its desktop app and stay hidden in the SDK, in every mode.

Based on pdfcraft 0.18.1, upstream commit `d47adeff`.

## [0.2.6] - 2026-11-05

Package and website wording only; no change to the viewer, the JavaScript API or the protocol.

### Changed

- The npm description, keywords and README, and the website, now say that Free PDF SDK is a PDF
  SDK based on PdfCraft, the open-source PDF engine by ArtCraft.

## [0.2.5] - 2026-11-05

pdfcraft updated to 0.18.1 and later upstream changes. No change to the JavaScript API or the
postMessage protocol.

### Fixed

- Rendering: black-and-white JBIG2 scans decode correctly in more files (refinement regions,
  references past a bitmap's edge, shared symbol dictionaries), scans stay sharp at screen size
  and smooth when zoomed in, a colour space, Indexed table or function given by reference is no
  longer lost, a shrunk image on a turned or mirrored page lines up with whole pixels, and a soft
  hyphen that a substitute font lacks still draws.
- Opening: every legal form of encryption is read (crypt filters by reference, a stream's own
  filter), objects that name another generation are found and kept, a negative trailer
  `/Size` is ignored, and large documents open faster.
- Forms: clearing a field's length limit leaves it with none, an XFA check box without a width is
  as wide as its box, positioned XFA drawings turn about their anchor, and FormCalc prints at
  most 15 significant digits.
- Redaction: rewritten form XObjects and structure titles go with the content they describe, and
  black-and-white scans are redacted pixel by pixel instead of losing the whole image.
- Editing: an edited OCR phrase under its scan is drawn on top, Arrange keeps a top-level inline
  image as one unit, replacing a header, footer, watermark or background is one step, and Fill &
  Sign keeps editing on Enter and keeps line breaks.
- Scrolling: the wheel no longer locks at a page edge in non-continuous views, the continuous
  view renders the pages ahead of the scroll, and the panel resize handle no longer covers the
  scroll bar.

### Added

- A customizable quick toolbar (hotbar): pick its commands and dock it to an edge. Commands the
  configuration hides are not offered (`quickToolbar` interface option as before).
- Freehand highlight, next to Highlight (`markup` feature).
- Bookmarks: cut, copy and paste bookmarks with their children (`bookmarks` feature).
- Right-click menus on the page and on a selected picture, with the usual page and picture
  actions; each entry shows only where the configuration allows it.
- Fill & Sign text takes a typed font size and a colour.
- Preferences are laid out as cards with a search box, and can show page-edge shadows and invert
  the middle-button drag (`preferences` feature).

### Changed

- The interface translations come from pdfcraft's new translation project (craft-i18n), with
  more of French and Turkish translated. The interface is available in 35 languages.
- Optimized copies store black-and-white images as CCITT Group 4 or JBIG2 when smaller.
- Building from source: the translations are checked out at the commit in `craft-i18n.rev`
  (`scripts/dev-env.ps1` does it), and a build without them fails rather than ship English only.

Based on pdfcraft 0.18.1, upstream commit `863af864`.

## [0.2.4] - 2026-10-29

pdfcraft updated to 0.15.0 and later upstream changes, on egui 0.37. No change to the JavaScript
API or the postMessage protocol.

### Fixed

- Rendering: an isolated DeviceCMYK transparency group blends in CMYK (also inside knockout
  groups, after a pattern and across large pages), a gray drawn with the Color blend mode is no
  longer drawn black, a non-isolated knockout group blends with the page under it, a stroke
  whose outline has a NaN is drawn, a form's stray `Q` no longer pops the page's saved states,
  and Type 1 fonts with an OpenType-wrapped CFF program draw their own face.
- Redaction: vector paths that cross a redaction mark are removed, not just clipped, so the
  redacted drawing can't be recovered from the file, and Type 3 glyphs and fonts the page no
  longer uses are removed too.
- Extracted and searched text is clipped to the page's CropBox.
- Forms: radio buttons joined to a group keep their selection, actions and export values;
  deleting one radio button removes only that button; clearing a field's value or default
  leaves it empty instead of taking its parent's; list boxes keep their selection and top row
  when their items are edited or sorted; auto-sized single-line text fills the field's height.
- Flattening keeps a NoRotate comment upright on a rotated page.
- XFA forms: BMP images whose pixel offset points into their headers are read correctly.
- Editing and redaction keep the text position across `Q` inside a text object.
- Updating a background, watermark or header and footer previews the page without the marks
  being replaced.
- A shading or masked image in a knockout group replaces only what is under its own shape.
- The pointer shows a link hand only where a click follows the link (with Select or Link).
- Pages that fail to render are not retried every frame.

### Added

- Bookmarks ▸ **New bookmarks from text styles**, for headings that aren't tagged
  (`bookmarks` feature).
- Organize pages ▸ **Page properties** sets the selected pages' tab order (`formDesign` feature).
- Import comments also takes another PDF and copies its comments onto the same pages
  (`comments` feature).
- Form script messages keep their title, icon and buttons, and every message is shown.
- Preferences: the reading-colour options are laid out more clearly, and their preview says
  when they're off (`preferences` feature).

### Changed

- The **Menu** button is now a menu bar (File, Edit, View, Sign, Window, Help) showing only
  the commands the configuration allows; the `menu` interface option shows or hides it as before.
- The side panels are docked panes that can be resized and closed but no longer float, move or
  group into tabs. `lockLayout` now only hides **Reset side panels**: there is no
  moving or floating left to lock.
- Dropdown lists grow back to fit their items after shrinking.
- Export Data as CSV keeps formula-like cells as text.
- The `viewer/` folder has a `snippets/` subfolder (a few lines of JavaScript the viewer
  imports). Serve the whole folder: `copy-viewer` and the release zip already include it.

### Based on

- pdfcraft upstream `3109bb2359759e24ef490e1cdbdba00722b20972` (0.15.0 and later) with the
  `free-pdf-sdk/patches` commits rebased onto it (exact commit in `version.json`).

## [0.2.3] - 2026-10-25

pdfcraft updated to 0.14.0 and later upstream changes. No change to the JavaScript API or the
postMessage protocol.

### Fixed

- Taps and clicks on the page are read once per frame, so a tap on a form field, check box or
  open editor works, and nothing drawn over a page (a dialog, a panel being dragged) lets a
  click through to it.
- Rendering follows the PDF specification more closely: luminosity soft masks in CMYK groups,
  Separation `/All` colours, twelve-ink DeviceN colours, Type 3 invisible text, tiling patterns
  at every zoom, symbolic TrueType fonts and stand-ins for fonts that aren't embedded.
- Comments without their own appearance are drawn: sticky-note icons (upright on rotated pages),
  named stamps, border dashes, and line comments' leader lines and captions.
- Check boxes and radio buttons without an appearance are drawn, with their caption and in the
  field's text colour; comb fields show their cells, and fields that don't scroll stop taking
  text when full.
- The viewer's Comments panel threads replies by the comment they answer (`/IRT`) and counts
  comments as Acrobat counts them. (`getAnnotations` and `annotationsChanged` still group replies
  by `/NM` as before.)
- A document opens at its own opening destination (page, position or named destination).
- Redaction: clearing marks leaves the page as it was, form fields are removed even from an
  empty form, and images drawn through a form without resources are kept.
- Typed Password-field values are never written to a saved, extracted or signed file.
- A static XFA form whose data fills thousands of fields opens in seconds.
- Many robustness fixes from pdfcraft's code audits: bounded xref streams and JBIG2 data, a CMap
  can no longer overflow the stack, and stricter XFDF, FDF and FormCalc parsing.
- Security advisories in dependencies: crypto-bigint 0.7.6 (RUSTSEC-2026-0387) and ctutils 0.4.5
  (RUSTSEC-2026-0385).

### Added

- Document Properties: a **Custom** tab for custom properties (editable with the
  `editContent` feature) and a **Space Audit** tab.
- Bookmarks show their title colour and style, and can set them (`bookmarks` feature).
- The Pages panel has a **Page tools** menu (insert, rotate, extract, delete), and page
  thumbnails a **Split document…** item; each shows only where its command is allowed.
- The Attachments panel: double-click an attachment (other than a PDF) to save it, or
  right-click it for Save and Delete (`download` feature to save, `editContent` to delete one of
  the document's own attachments).
- **Flatten comments** in the page's right-click menu and the Comments panel's menu
  (`flatten` feature).
- Measurement: type or pick an architect's 1:N drawing scale, applied at once.
- The arrow keys move the selected comment (where its feature is on); added text boxes and images
  can be pasted.
- Forms: an editable combo box takes a typed value, and the date picker has a **Today** button.
- Extract pages takes typed page ranges.
- PDF Optimizer can target a PDF version and choose whether to use object streams (`download`
  feature).
- All tools expands to a full, searchable view listing the tools the configuration allows.
- Persian interface translation.

### Changed

- The secured-document notice has a "Don't show again" button.
- pdfcraft's new Edit ▸ **Attach a file** is not offered: it needs a native file picker. The
  Attach file comment tool is unchanged.

### Based on

- pdfcraft upstream `71b47b519d2c295c2068dc89a8d75690fc7dd7e5` (0.14.0 and later) with the
  `free-pdf-sdk/patches` commits rebased onto it (exact commit in `version.json`).

## [0.2.2] - 2026-10-23

pdfcraft updated to 0.13.0 (through 0.12.0). No change to the JavaScript API or the postMessage
protocol.

### Fixed

- Applying redactions and flattening work on a copy: a page refused part way leaves the
  document as it was.
- Many robustness fixes from pdfcraft's code audits: decoding is bounded across all filter
  stages, image export refuses a bad raster instead of failing, and form, XFA date and signature
  parsing are stricter.
- Form fields show their tooltip on hover.

### Added

- View ▸ Page display ▸ **Show gaps between pages** (on by default): turn it off for a gapless
  continuous view. Always available; hide it with the `view.page_gaps` id.
- Lines, connected lines, polygons and clouds can be reshaped by dragging their ends and corners
  (`shapes` feature).
- Remove a document's PDF/A identification from the PDF/A dialog (`standards` feature).
- Header and footer can shrink the page content out of their way, and use Times or Courier.
- A new bookmark goes where the reader is; Pages panel thumbnails can be resized.
- French and Brazilian Portuguese interface translations completed; Polish and others extended.

### Changed

- The "Save changes?" prompt can be answered from the keyboard: the arrow keys and Tab move
  between its buttons and Enter or Space press the chosen one. When the configuration doesn't
  allow saving, the choice starts on Cancel and never lands on Save.

### Based on

- pdfcraft upstream `0dc77fe4ed8810b9e9f25b9dd050afae662c062a` (0.13.0) with the
  `free-pdf-sdk/patches` commits rebased onto it (exact commit in `version.json`).

## [0.2.1] - 2026-10-22

pdfcraft updated to 0.11.0 and later upstream changes. No change to the JavaScript API or the
postMessage protocol.

### Fixed

- Redaction: "Remove hidden information" and "Sanitize document" now evaluate
  optional-content membership dictionaries (OCMDs) when they remove hidden layers, so content a
  document actually shows is kept and content it hides is removed; malformed visibility data is
  treated conservatively.
- Rendering reads each object stream's index once instead of again for every object in it.
- PNG export is 3-5x faster for opaque pages, at the same file size.

### Added

- Prepare a form ▸ **Calculation order** (`formDesign` feature): a page to read, check, fix and
  set the order calculated fields run in. Renaming a field renames it in the calculations that
  read it.
- Prepare a form ▸ **Text field table** (`formDesign` feature): draw a grid of text fields (rows
  and columns) as one edit.
- Norwegian Bokmål interface and date language.

### Changed

- The mode bar has no Read tab, as in Acrobat; Read mode stays a View command, and a read-only
  configuration still pins the viewer to it.
- The Edit panel and Format text are laid out as Acrobat's; the Tools panel has no tab strip
  while docked on its own; Organize pages remembers its thumbnail size.

### Based on

- pdfcraft upstream `88dad98dd478d255399b1405b33765f4da542704` (0.11.0 and later main) with the
  `free-pdf-sdk/patches` commits rebased onto it (exact commit in `version.json`). The fork's
  profile gates also cover the new Edit panel.

## [0.2.0] - 2026-10-21

### Changed

- The npm package is published under the mecorelabs organisation as `@mecorelabs/free-pdf-sdk`
  (imports become `@mecorelabs/free-pdf-sdk`, `@mecorelabs/free-pdf-sdk/react` and so on). The
  CLI keeps its name: `free-pdf-sdk copy-viewer`.

### Added

- The viewer's About dialog no longer has the Contributors and Models tabs: they listed
  pdfcraft's project contributors and the AI models used to build it. pdfcraft's attribution
  stays in `NOTICE` and `third-party/` (pdfcraft fork: `Brand::credits`).
- `loader` option: your own SVG, GIF or other image as the loading animation while the viewer
  starts and while a document opens (`loader` attribute on `<free-pdf-viewer>`). By default a
  built-in spinner now covers the viewer until it is ready; `loader: false` turns it off.
- No `ocr` feature: the browser build has no OCR models, so text recognition is not offered and the viewer's OCR tools are hidden.
- The sample document's floor plan has four layers (Structure, Furniture, Electrical, Dimensions) for the Layers panel.
- **Configuration model.** Eight modes (`view`, `review`, `annotate`, `fill`, `sign`, `organize`,
  `edit`, `full`), each a preset of 31 features, plus per-feature overrides (`features`) and
  interface options (`ui`: Tools panel, tools rail, quick toolbar, right rail, zoom and page
  navigation, menu, search box, individual panels, layout lock, planned tools, external
  links). A feature that is off is hidden from every menu, submenu, context menu, toolbar,
  panel, dialog and keyboard shortcut, and its actions are refused if reached (pdfcraft fork:
  every command, tool group, document edit and annotation kind belongs to one feature).
- API: `setFeatures`, `setUi`, `getConfig`; `setMode` accepts every mode. Unknown feature,
  option and panel names are rejected with `BAD_REQUEST`.
- Framework integrations: `@mecorelabs/free-pdf-sdk/react` (component and ref handle),
  `@mecorelabs/free-pdf-sdk/vue` (component), `@mecorelabs/free-pdf-sdk/svelte` (action) and `@mecorelabs/free-pdf-sdk/element`
  (`<free-pdf-viewer>` Web Component, for Angular and any other framework), all built on a shared
  controller that turns option changes into API calls.
- npm package with the viewer files and a CLI: `npx @mecorelabs/free-pdf-sdk copy-viewer <folder>`
  (`scripts/build.ps1` stages it in `dist/npm`).
- The landing site (`site/`, Firebase Hosting): home page, live demo running the real SDK, and
  documentation for people and for AI agents (`/llms.txt`, `/llms-full.txt`, Markdown pages, a
  JSON Schema of the options). Tables come from `docs/reference/config.json`, which a test keeps
  in step with the code.
- Brand: the Free PDF SDK logo (vector, traced from the artwork) and brand colours in the viewer.
- A synthetic demo document (cover with a floor plan, an approval form, a dimensioned
  specification) in `tests/fixtures/demo.pdf`.

### Changed

- `importXfdf` and `deleteAllAnnotations` reject with `READ_ONLY` whenever the configuration
  has no annotation feature (not only in `view` mode).
- Any configuration without a document-changing feature is read-only (the viewer stays in Read
  mode), whatever its mode.

### Added (earlier in 0.2.0)

- Annotate mode: a closed Tools drawer (or one Read mode hides) leaves a slim rail on its side,
  the left by default, to pull it back out: the chevron reopens it as it was, and each tool
  group's coloured icon opens that group (pdfcraft fork patch).

### Fixed

- Annotate mode: the Tools drawer lists all four tool groups (Fill & Sign, Add comments, Add a
  stamp, Measure objects). Measure objects was hidden behind "View more" (pdfcraft fork patch).
  The drawer now opens on that list instead of inside Add comments.

### Based on

- pdfcraft upstream `6fb6b7cf6fd8dc105fdd56a764d207cff6140694` (0.10.0) with the
  `free-pdf-sdk/patches` commits (exact commit in `version.json`).

## [0.1.0] - 2026-10-20

### Added

- `FreePdf.init(element, options)`: an iframe-isolated viewer on the host's origin, with
  `baseUrl`, `document` (`url` or `data`), `mode` (`view` | `annotate`), `author`, `theme`,
  `password`, `disabledElements`, `locale`, `timeoutMs` and early `listeners`.
- Methods: `load`, `unlock`, `getPermissions`, `importXfdf`, `exportXfdf`, `getAnnotations`,
  `deleteAllAnnotations`, `setAuthor`, `setTheme`, `setMode`, `setDisabledElements`,
  `setLocale`, `getPageCount`, `goToPage`, `setZoom`, `isDirty`, `save`, `version`, `destroy`,
  `on`/`off`.
- Events: `ready`, `documentLoaded`, `documentError`, `annotationsChanged`, `dirtyChanged`,
  `error`, `saveRequested`.
- postMessage RPC protocol version 1: request ids, typed `{ code, message }` errors, channel ids,
  origin and source checks on both sides, validated inputs.
- Standard XFDF import and export (author in `title`), exact comment counts, replies.
- Owner-password-protected AES-256 PDFs: permissions reported, `unlock(ownerPassword)`.
- Locked view mode and comments-only annotate mode (pdfcraft UI profile patch).
- White-label branding from `brand/` (pdfcraft Brand patch); no ArtCraft or PdfCraft marks.
- Build (`scripts/build.ps1`), upstream update (`scripts/update-upstream.ps1`) and release
  (`scripts/release.ps1`) scripts; CI; Playwright e2e tests; docs.

### Based on

- pdfcraft upstream `6fb6b7cf6fd8dc105fdd56a764d207cff6140694` (0.10.0) with the
  `free-pdf-sdk/patches` commits (exact commit in `version.json`).

[Unreleased]: https://github.com/GeorgeMilroy/free-pdf-sdk/compare/v0.2.2...HEAD
[0.2.2]: https://github.com/GeorgeMilroy/free-pdf-sdk/compare/v0.2.1...v0.2.2
[0.2.1]: https://github.com/GeorgeMilroy/free-pdf-sdk/compare/v0.2.0...v0.2.1
[0.2.0]: https://github.com/GeorgeMilroy/free-pdf-sdk/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/GeorgeMilroy/free-pdf-sdk/releases/tag/v0.1.0
