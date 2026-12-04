// Collects the licences and notices the SDK must ship into third-party/, from the pdfcraft
// commit in Cargo.lock and from the crates cargo resolved. Run after every pdfcraft update
// (scripts/update-upstream.ps1 does).
//
// Usage: node scripts/collect-notices.mjs [--pdfcraft <path to a pdfcraft clone>]
// Without --pdfcraft it reads cargo's own checkout of the locked commit.

import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const repo = resolve(fileURLToPath(new URL(".", import.meta.url)), "..");
const out = join(repo, "third-party");

function arg(name) {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

const metadata = JSON.parse(
  execFileSync("cargo", ["metadata", "--format-version", "1", "--locked", "--filter-platform", "wasm32-unknown-unknown"], {
    cwd: repo,
    maxBuffer: 256 * 1024 * 1024,
  }).toString(),
);
const pkg = (name, version) => metadata.packages.find((p) => p.name === name && (!version || p.version.startsWith(version)));

const engine = pkg("pdfcraft-engine");
if (!engine) throw new Error("pdfcraft-engine is not in cargo metadata");
const rev = /#([0-9a-f]{40})$/.exec(engine.source ?? "")?.[1];
if (!rev) throw new Error(`pdfcraft-engine has no git rev: ${engine.source}`);
// The upstream pdfcraft commit the patches sit on: the rev of the storytold/pdfcraft pins.
const upstreamRev = /git = "https:\/\/github\.com\/storytold\/pdfcraft", rev = "([0-9a-f]{40})"/.exec(readFileSync(join(repo, "Cargo.toml"), "utf8"))?.[1];
if (!upstreamRev) throw new Error("Cargo.toml has no storytold/pdfcraft rev");

// The pdfcraft root: a clone given on the command line (read at the locked rev), or cargo's checkout.
const clone = arg("pdfcraft");
const fromPdfcraft = (path) => {
  if (clone) return execFileSync("git", ["-C", clone, "show", `${rev}:${path}`], { maxBuffer: 64 * 1024 * 1024 });
  const root = resolve(dirname(engine.manifest_path), "..", "..");
  return readFileSync(join(root, path));
};
const fromCrate = (name, path, version) => {
  const p = pkg(name, version);
  if (!p) throw new Error(`${name} is not in the dependency graph`);
  return readFileSync(join(dirname(p.manifest_path), path));
};

// The pdfcraft crates the fork's patches (free-pdf-sdk/patches) modify. NOTICE must name each one
// as "(name)", and the README below names them from this list. With a clone, the script stops
// when the patches change code in a crate not listed here (a tests/ folder or a tests.rs file
// aside), so a newly modified crate can't go unnamed.
const patchedCrates = [
  { name: "pdfcraft-ui-egui", dir: "crates/ui-egui/", what: "interface crate" },
  { name: "pdfcraft-engine", dir: "crates/engine/", what: "engine crate" },
];
const notice = readFileSync(join(repo, "NOTICE"), "utf8");
for (const { name } of patchedCrates) {
  if (!notice.includes(`(${name})`)) throw new Error(`NOTICE must name "(${name})" among the pdfcraft crates Free PDF SDK modifies`);
}
if (clone) {
  const changed = execFileSync("git", ["-C", clone, "diff", "--name-only", "--no-renames", `${upstreamRev}...${rev}`, "--", "crates", "vendor"], {
    maxBuffer: 64 * 1024 * 1024,
  })
    .toString()
    .split(/\r?\n/)
    .filter((path) => path && !/(^|\/)tests(\/|\.rs$)/.test(path) && !patchedCrates.some(({ dir }) => path.startsWith(dir)));
  const unnamed = [...new Set(changed.map((path) => path.split("/").slice(0, 2).join("/")))];
  if (unnamed.length > 0) {
    throw new Error(
      `the patches change ${unnamed.join(", ")}: add the crate to patchedCrates in scripts/collect-notices.mjs, ` +
        "to NOTICE and to the -PatchedCrates default in scripts/update-upstream.ps1",
    );
  }
}
const patchedText = patchedCrates.map(({ name, what }) => `${what} (${name})`).join(" and ");

const files = [
  ["pdfcraft/LICENSE-MIT", () => fromPdfcraft("LICENSE-MIT")],
  ["pdfcraft/LICENSE-APACHE", () => fromPdfcraft("LICENSE-APACHE")],
  ["pdfcraft/NOTICE", () => fromPdfcraft("NOTICE")],
  ["pdfcraft/ATTRIBUTION.md", () => fromPdfcraft("ATTRIBUTION.md")],
  ["lucide/LICENSE-lucide.txt", () => fromPdfcraft("assets/icons/LICENSE-lucide.txt")],
  ["icons/LICENSE-freehand-highlighter.txt", () => fromPdfcraft("assets/icons/LICENSE-freehand-highlighter.txt")],
  ["fonts/OFL-Inter.txt", () => fromPdfcraft("assets/fonts/OFL-Inter.txt")],
  ["fonts/OFL-JetBrainsMono.txt", () => fromPdfcraft("assets/fonts/OFL-JetBrainsMono.txt")],
  ["fonts/OFL-DancingScript.txt", () => fromPdfcraft("assets/fonts/OFL-DancingScript.txt")],
  // Licences of the crates pdfcraft's [patch.crates-io] redirects are read where cargo resolved
  // those crates, so they follow that section when it changes: hayro now comes from
  // storytold/craft-libs, lopdf from pdfcraft's vendor/.
  ["foxit/LICENSE_FOXIT", () => fromCrate("hayro-interpret", "assets/LICENSE_FOXIT")],
  ["icc/CGATS_LICENSE.txt", () => fromCrate("hayro-interpret", "assets/CGATS_LICENSE.txt")],
  ["hayro/LICENSE-MIT", () => fromCrate("hayro", "LICENSE-MIT")],
  ["hayro/LICENSE-APACHE", () => fromCrate("hayro", "LICENSE-APACHE")],
  ["lopdf/LICENSE", () => fromCrate("lopdf", "LICENSE")],
  ["adobe-cmaps/LICENSE.txt", () => fromCrate("hayro-cmap", "assets/LICENSE.txt")],
];

// pdfcraft's interface translations, embedded from a craft-i18n checkout at the commit in
// craft-i18n.rev (scripts/dev-env.ps1 sets CRAFT_I18N_DIR). Required: release builds embed them.
const i18nDir = process.env.CRAFT_I18N_DIR;
if (!i18nDir || !existsSync(join(i18nDir, "locales"))) {
  throw new Error("CRAFT_I18N_DIR must name a craft-i18n checkout (dot-source scripts/dev-env.ps1)");
}
const i18nRev = readFileSync(join(repo, "craft-i18n.rev"), "utf8").trim();
const i18nHead = execFileSync("git", ["-C", i18nDir, "rev-parse", "HEAD"]).toString().trim();
if (i18nHead !== i18nRev) throw new Error(`CRAFT_I18N_DIR is at ${i18nHead}, not craft-i18n.rev's ${i18nRev}`);
for (const name of ["LICENSE-MIT", "LICENSE-APACHE", "ATTRIBUTION.md"]) {
  files.push([`craft-i18n/${name}`, () => readFileSync(join(i18nDir, name))]);
}

// egui's default fonts: every licence file epaint_default_fonts ships.
// Fail rather than drop them: the fonts are compiled into the viewer.
const fonts = pkg("epaint_default_fonts");
if (!fonts) throw new Error("epaint_default_fonts is not in the dependency graph");
const fontDir = join(dirname(fonts.manifest_path), "fonts");
for (const name of ["UFL.txt", "Hack-Regular.txt", "OFL.txt", "emoji-icon-font-mit-license.txt"]) {
  if (!existsSync(join(fontDir, name))) throw new Error(`epaint_default_fonts ${fonts.version} has no fonts/${name}`);
  files.push([`egui-default-fonts/${name}`, () => readFileSync(join(fontDir, name))]);
}

// Every crate compiled for the browser, as the viewer's build resolves them (scripts/build.ps1
// builds fps-viewer alone for wasm32-unknown-unknown): cargo tree resolves that build's graph.
// cargo metadata's graph is the whole workspace's, with features merged as that build doesn't, so
// it also holds crates the viewer never compiles (at pdfcraft 0.23.2, 52, a TLS stack among them).
const tree = execFileSync(
  "cargo",
  ["tree", "--locked", "-p", "fps-viewer", "--target", "wasm32-unknown-unknown", "-e", "normal", "--prefix", "none", "--format", "{p}"],
  { cwd: repo, maxBuffer: 64 * 1024 * 1024 },
).toString();
const built = new Set(
  tree
    .split(/\r?\n/)
    .map((line) => /^(\S+) v(\S+)/.exec(line))
    .filter(Boolean)
    .map(([, name, version]) => `${name} ${version}`),
);
const ids = new Set(metadata.packages.filter((p) => built.has(`${p.name} ${p.version}`)).map((p) => p.id));
if (!metadata.packages.some((p) => p.name === "fps-viewer" && ids.has(p.id))) throw new Error("cargo tree lists no fps-viewer");

// Code derived from the Independent JPEG Group's libjpeg (a crate whose licence names IJG): the
// viewer ships it compiled, so its documentation must say "this software is based in part on the
// work of the Independent JPEG Group", and the IJG terms ship with it. They are read from the
// crate's own source header; a crate not listed here fails rather than going unnoticed.
const IJG_TERMS = { "jpeg-encoder": "src/fdct.rs" };
const ijg = metadata.packages.filter((p) => ids.has(p.id) && /\bIJG\b/.test(p.license ?? ""));
for (const p of ijg) {
  const source = IJG_TERMS[p.name];
  if (!source) throw new Error(`${p.name} ${p.version} is licensed ${p.license}: add the file holding its IJG terms to IJG_TERMS`);
  const header = /^\/\*([\s\S]*?)\*\//.exec(fromCrate(p.name, source, p.version).toString("utf8"))?.[1] ?? "";
  const terms = header
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*\* ?/, "").trimEnd())
    .join("\n")
    .trim();
  if (!terms.includes("Independent JPEG Group") || !terms.includes("If only executable code is distributed")) {
    throw new Error(`${p.name} ${p.version} ${source} no longer starts with the IJG terms`);
  }
  files.push([`ijg/${p.name}-IJG.txt`, () => `${p.name} ${p.version}, ${source}:\n\n${terms}\n`]);
}
const ijgRows = ijg.map((p) => `| ${p.name} ${p.version}: JPEG code based on the Independent JPEG Group's libjpeg | ${p.license} | ijg/${p.name}-IJG.txt |`);
const ijgNotice = ijg.length
  ? `- JPEG encoding (${ijg.map((p) => p.name).join(", ")}): this software is based in part on the work of the Independent
  JPEG Group. The IJG terms are in ijg/.
`
  : "";

// Every file is read before third-party/ is deleted, so one that can't be read (a path that moved
// in pdfcraft or in a crate) stops the script with the folder as it was.
const contents = files.map(([target, read]) => [target, read()]);
rmSync(out, { recursive: true, force: true });
for (const [target, data] of contents) {
  const path = join(out, target);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, data);
}

writeFileSync(
  join(out, "README.md"),
  `# Third-party notices

Free PDF SDK is built on [pdfcraft](https://github.com/storytold/pdfcraft) by the ArtCraft Team
and the PdfCraft contributors (MIT OR Apache-2.0), at upstream commit \`${upstreamRev}\`.
Free PDF SDK modifies pdfcraft's ${patchedText} with opt-in hooks for
white-label branding, for hiding features and for embedding the viewer in a web page; the
modified build is \`${rev}\`
(\`pdfcraftRev\` in \`version.json\`). The viewer's .wasm embeds the material below; each
licence is in this folder. Generated by \`scripts/collect-notices.mjs\` — do not edit by hand.

| Material | Licence | File |
|---|---|---|
| pdfcraft | MIT OR Apache-2.0 | pdfcraft/LICENSE-MIT, pdfcraft/LICENSE-APACHE, pdfcraft/NOTICE, pdfcraft/ATTRIBUTION.md |
| craft-i18n interface translations (commit \`${i18nRev}\`) | MIT OR Apache-2.0 | craft-i18n/LICENSE-MIT, craft-i18n/LICENSE-APACHE, craft-i18n/ATTRIBUTION.md |
| Lucide icons | ISC, and MIT for the Feather-derived icons | lucide/LICENSE-lucide.txt |
| Freehand highlighter icon, by Combiler01 | CC0-1.0 | icons/LICENSE-freehand-highlighter.txt |
| Inter, JetBrains Mono, Dancing Script (Reserved Font Name "Dancing Script") | SIL OFL 1.1 | fonts/ |
| Foxit standard-14 substitute fonts (via hayro-interpret) | BSD-3-Clause | foxit/LICENSE_FOXIT |
| Adobe CMap resources (via hayro-cmap) | BSD-3-Clause | adobe-cmaps/LICENSE.txt |
| CGATS001Compat ICC profile | CC0-1.0 | icc/CGATS_LICENSE.txt |
| hayro, hayro-interpret | Apache-2.0 OR MIT | hayro/ |
| lopdf | MIT | lopdf/LICENSE |
| egui default fonts: Ubuntu Light, Hack, Noto Emoji, emoji-icon-font | UFL 1.0, MIT/Bitstream Vera, OFL 1.1, MIT | egui-default-fonts/ |
${ijgRows.map((r) => `${r}\n`).join("")}
Required notices:

- Foxit standard-14 substitute fonts: Copyright 2014 PDFium Authors. All rights reserved.
  Original code copyright 2014 Foxit Software Inc. Redistributed under the BSD-3-Clause licence.
- CMap resources: Copyright 1990-2023 Adobe. All rights reserved. Redistributed under the
  BSD-3-Clause licence. Neither the name of Adobe nor the names of its contributors are used to
  endorse or promote this product.
${ijgNotice}
The ArtCraft and PdfCraft names and logos are trademarks of the ArtCraft Team. Free PDF SDK does
not use them as its name or logo, does not ship the logos, and is not endorsed by the ArtCraft
Team; NOTICE gives examples of where pdfcraft's name remains.

Other Rust crates compiled into the viewer are listed, with their licences, in
\`crates.md\` (generated from Cargo.lock).
`,
);

// Every crate compiled for the browser, with its declared licence.
const rows = metadata.packages
  .filter((p) => ids.has(p.id) && !p.name.startsWith("fps-"))
  .map((p) => `| ${p.name} | ${p.version} | ${p.license ?? p.license_file ?? "see crate"} |`)
  .sort();
writeFileSync(
  join(out, "crates.md"),
  `# Rust crates in the viewer\n\nGenerated by \`scripts/collect-notices.mjs\` from Cargo.lock (wasm32 target).\n\n| Crate | Version | Licence |\n|---|---|---|\n${rows.join("\n")}\n`,
);
console.log(`third-party/: ${files.length} licence files, ${rows.length} crates, pdfcraft ${rev}`);
