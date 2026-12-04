# Updating pdfcraft

Free PDF SDK uses pdfcraft as git dependencies pinned to one commit, plus a short stack of
patches on the fork branch `free-pdf-sdk/patches`. Taking a new upstream means rebasing that
stack and moving the pins.

## The pieces

| Where | What |
|---|---|
| `D:\Developments\storytold\pdfcraft` | Your clone. `origin` = github.com/GeorgeMilroy/pdfcraft (fork), `upstream` = github.com/storytold/pdfcraft. |
| `D:\Developments\storytold\pdfcraft-fps` | A worktree of `free-pdf-sdk/patches`, so your `dev` checkout is never disturbed. |
| `Cargo.toml` `[workspace.dependencies]` | `git = "https://github.com/storytold/pdfcraft", rev = "<upstream commit>"` |
| `Cargo.toml` `[patch."https://github.com/storytold/pdfcraft"]` and `[patch.crates-io]` | `git = "https://github.com/GeorgeMilroy/pdfcraft", rev = "<patch-branch commit>"` |
| tags `fps-upstream-<date>` | Every patch-branch commit the SDK was built from, so it stays reachable after the branch is force-pushed. |
| `craft-i18n.rev` | The storytold/craft-i18n commit pdfcraft embeds its interface translations from (the one upstream's own `craft-i18n.rev` names). `scripts/dev-env.ps1` checks it out into `target/craft-i18n` and sets `CRAFT_I18N_DIR` and `CRAFT_I18N_REQUIRED=1`; CI checks it out too. A build without it would be English only, so it fails instead. |

## The patches

The patches are the commits on top of the upstream commit `Cargo.toml` pins (its
storytold/pdfcraft `rev`). That commit is on `upstream/main`, or on upstream's release line when
the last update took a release tag (`-Upstream`, below), so list them from it rather than from
`upstream/main`. From this repository's root:

```powershell
$toml = Get-Content Cargo.toml -Raw
$base = [regex]::Match($toml, 'storytold/pdfcraft", rev = "([0-9a-f]{40})"').Groups[1].Value
git -C D:\Developments\storytold\pdfcraft log --oneline "$base..free-pdf-sdk/patches"
```

Each is one concern, prefixed `free-pdf-sdk:`, an opt-in hook whose default keeps pdfcraft's
behaviour, with its own tests, in `crates/ui-egui/tests/` or beside the code it changes (and in
`crates/engine/` for what the patches add there: the switch for scripts' template pages, the
count of undo steps taken and the public reading of XFA data files). They follow pdfcraft's CLAUDE.md:
never panic, no `unsafe`, checked arithmetic, scoped `cargo test -p <crate> -j 2` (never a full
`--workspace` build). Each can be offered upstream as a PR; once upstream has an equivalent,
drop the patch in the next rebase.

## The update, step by step

`scripts/update-upstream.ps1` does all of this and stops at the first failure. It never pushes.

1. `git fetch upstream` (and `origin`). The new base is `-Upstream`: `upstream/main` by default,
   or a release tag (`-Upstream v0.23.2`) when upstream's release line carries fixes that `main`
   doesn't have yet. It is resolved to its commit once, so a background fetch changes nothing.
   Upstream doesn't merge its release line into `main`, so going from a release tag back to
   `main` drops the tag's commits that `main` has no equivalent of yet. List them first with
   `git -C D:\Developments\storytold\pdfcraft log --oneline --no-merges --cherry-pick --right-only
   <new base>...<pinned commit>`.
2. Bring the fork's `main` up to the new base: fast-forward when possible; when the fork has
   its own commits (it currently carries a dependabot bump), merge the base into it locally. A
   conflict stops the script.
3. Rebase the patches - the commits on top of the upstream commit `Cargo.toml` pins now - onto
   the new base in its worktree (`git rebase --onto`, so moving between `main` and a release tag
   replays only the patches). On a conflict: resolve in the worktree (`git status`, edit,
   `git add`, `git rebase --continue`), run the script again; it sees the branch is on the new
   base and goes on.
4. Scoped pdfcraft checks for the patched crates (`-PatchedCrates`, by default
   `pdfcraft-ui-egui` and `pdfcraft-engine`): `cargo fmt -p … --check`,
   `cargo clippy -p … -j 2 --all-targets -D warnings`, `cargo test -p … -j 2`.
5. Tag the new patch commit `fps-upstream-<yyyymmdd>`.
6. Move the pins in `Cargo.toml` (upstream commit and patch commit), the commit in `NOTICE`, and
   `craft-i18n.rev` to the translations commit upstream pdfcraft names.
7. `cargo update -p pdfcraft-engine -p pdfcraft-ui-egui`; move the crates.io packages that
   upstream pdfcraft's `Cargo.lock` has newer, within their semver range, to its versions
   (`scripts/match-upstream-lock.mjs`: pdfcraft's CI tested them, and advisory fixes land there
   first; cargo also moves what a moved package needs, and the script lists every package that
   changed and the pre-releases it leaves alone); regenerate `third-party/`, then this
   repository's fmt, clippy (native and wasm), tests, build and e2e tests.

Then it prints the push commands, for example:

```powershell
git -C "D:\Developments\storytold\pdfcraft" push --force-with-lease=free-pdf-sdk/patches:<old> origin free-pdf-sdk/patches
git -C "D:\Developments\storytold\pdfcraft" push origin fps-upstream-20261020
git -C "D:\Developments\storytold\pdfcraft" push origin main
git -C "D:\Developments\free-pdf-sdk" push origin HEAD
```

Push the fork first: CI (and anyone else building) fetches the patch commit from GitHub.

```powershell
./scripts/update-upstream.ps1                         # defaults to the paths above
./scripts/update-upstream.ps1 -Upstream v0.23.2       # a release tag instead of upstream/main
./scripts/update-upstream.ps1 -PatchedCrates pdfcraft-ui-egui,pdfcraft-xfdf
```

The script moves only the pdfcraft revs. When pdfcraft's own `[patch.crates-io]` changes (a
vendored crate moves to a git source, egui or winit move to another revision), mirror it in
this repository's `Cargo.toml` by hand before running it, and describe it in
`docs/architecture.md`. The same goes for the `craft` dependency (storytold/craft-libs, which
the viewer uses to start pdfcraft as pdfcraft's own web build does): its `rev` is the one
pdfcraft's `Cargo.toml` names for `craft`.

## Doing it with Claude Code

Type `/update-pdfcraft`, or `/update-pdfcraft v0.23.2` to build on a release tag. The skill
(`.claude/skills/update-pdfcraft/SKILL.md`) reviews the upstream range, and what a new base
would leave behind, before touching anything, runs the script, resolves rebase conflicts by
keeping each patch's hook on top of upstream's code, places new upstream commands in the UI
profile, checks new features work in the browser build, verifies, and reports. It never pushes
or commits here.

Type `/release-pdfcraft-update` (a release tag after it, as above) for the whole cycle unattended
(`.claude/skills/release-pdfcraft-update/SKILL.md`): the same update, then independent reviewers
check the diff and patch stack, it commits the update and a patch-version "Prepare" commit (no
co-author lines), pushes the fork, runs `scripts/release.ps1`, pushes `main` and the tag, waits
for CI to pass, publishes to npm, and deploys the landing site after checking its hand-written
claims, counts and screenshots against the release. It stops and reports instead of pushing
on a conflict it can't resolve cleanly, a decision that needs you (a new public feature, a
protocol change, a licence, a fix or feature the new base would drop) or a failing check; run it
again with the same base to resume. It also stops before the npm publish: run
`npm run publish:npm:prod` in your own terminal (npm prints a link and you approve it with your
passkey in the browser), tell it you have, and it deploys the site.

## Building before the fork commit is pushed

Cargo fetches `https://github.com/GeorgeMilroy/pdfcraft` at the commit in `Cargo.lock`. Before
you push it, point Cargo at your clone for this shell only:

```powershell
. ./scripts/dev-env.ps1 -LocalFork D:\Developments\storytold\pdfcraft
cargo test -p fps-tests -j 2
./scripts/build.ps1 -LocalFork D:\Developments\storytold\pdfcraft
```

It sets `CARGO_NET_GIT_FETCH_WITH_CLI=true` and a process-scoped git `url.<clone>.insteadOf`
rewrite (`GIT_CONFIG_COUNT/KEY/VALUE`). Your global git config is untouched, and `Cargo.toml` and
`Cargo.lock` keep the real URL, so nothing changes after the push.

## Adding a patch

1. Check first that the SDK can't do it from outside: `crates/viewer/src/host.rs` wraps
   `PdfCraftApp` and can reach every public field and method between frames.
2. In the worktree: one commit, `free-pdf-sdk: <what>`, default = unchanged behaviour, a test
   that fails without it (revert the hook and run it), scoped fmt/clippy/test.
3. Move the patch pin in `Cargo.toml` to the new commit and run
   `cargo update -p pdfcraft-ui-egui`. If the patch changes a pdfcraft crate no other patch
   changes, add that crate to `patchedCrates` in `scripts/collect-notices.mjs`, name it in
   `NOTICE` beside the other modified crates (in parentheses, as they are), and add it to the
   `-PatchedCrates` default in `scripts/update-upstream.ps1`.
4. Regenerate `third-party/` with `node scripts/collect-notices.mjs --pdfcraft <clone>` (after
   `dev-env.ps1`, as above; it stops when the patches change a crate `patchedCrates` doesn't
   list), then run this repository's tests, which check that `third-party/` names the pins.
5. List it in docs/architecture.md.
