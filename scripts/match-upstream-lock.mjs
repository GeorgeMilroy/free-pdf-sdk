#!/usr/bin/env node
// Moves crates.io packages in this repo's Cargo.lock up to the versions pdfcraft's own lock has,
// where pdfcraft's is newer in the same semver range: pdfcraft's CI builds and tests with them,
// and advisory fixes (RUSTSEC) land in its lock first. `cargo update -p pdfcraft-engine` doesn't
// move a shared dependency the SDK's lock already satisfies. Asks cargo for no move down or out
// of a package's range. Cargo also moves what a moved package needs, so a planned move cargo has
// already made along with an earlier one is skipped (and said). A move cargo refuses at its turn,
// as it does while a package that pins it exactly (`futures-util` pins `futures-macro`) is still
// behind, is looked at again after the others: said and dropped when a later move took the
// package to or past its target, or out of the lock, tried again otherwise, and again after a
// pass in which a retry went through; only a move still refused then fails the run. Every package
// that changed is listed at the end. Build metadata (`1.1.5+spec-1.1.0`) doesn't count in the
// comparison. Pre-release versions are not compared: where they differ from pdfcraft's they are
// listed, and left alone. Git and path packages are left alone.
//
//   node scripts/match-upstream-lock.mjs --pdfcraft <pdfcraft clone> --rev <commit> [--dry-run]
//
// Run from the repository root (update-upstream.ps1 step 7 does, after the pdfcraft update).
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

function arg(name) {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

const pdfcraft = arg("--pdfcraft");
const rev = arg("--rev");
const dryRun = process.argv.includes("--dry-run");
if (!pdfcraft || !rev) {
  console.error("usage: node scripts/match-upstream-lock.mjs --pdfcraft <pdfcraft clone> --rev <commit> [--dry-run]");
  process.exit(2);
}

/** The crates.io packages of a Cargo.lock: name -> list of versions. */
function registryPackages(text) {
  const out = new Map();
  for (const block of text.split("[[package]]").slice(1)) {
    const name = /^name = "([^"]+)"/m.exec(block)?.[1];
    const version = /^version = "([^"]+)"/m.exec(block)?.[1];
    const source = /^source = "([^"]+)"/m.exec(block)?.[1];
    if (!name || !version || !source?.startsWith("registry+")) continue;
    if (!out.has(name)) out.set(name, []);
    out.get(name).push(version);
  }
  return out;
}

/** [major, minor, patch] of a release version, build metadata aside; null for a pre-release. */
function parse(version) {
  const m = /^(\d+)\.(\d+)\.(\d+)(?:\+[0-9A-Za-z.-]+)?$/.exec(version);
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
}

const preRelease = (version) => /^\d+\.\d+\.\d+-/.test(version);

/** Whether `b` is in `a`'s caret range (Cargo's default requirement). */
function compatible(a, b) {
  if (a[0] !== b[0]) return false;
  if (a[0] > 0) return true;
  if (a[1] !== b[1]) return false;
  return a[1] > 0 || a[2] === b[2];
}

function newer(a, b) {
  for (let i = 0; i < 3; i++) {
    if (b[i] !== a[i]) return b[i] > a[i];
  }
  return false;
}

/** Every package whose versions differ between two locks, as "name: old -> new" lines. */
function changes(before, after) {
  const lines = [];
  for (const name of [...new Set([...before.keys(), ...after.keys()])].sort()) {
    const was = before.get(name) ?? [];
    const now = after.get(name) ?? [];
    const gone = was.filter((v) => !now.includes(v));
    const added = now.filter((v) => !was.includes(v));
    if (gone.length > 0 || added.length > 0) lines.push(`  ${name}: ${gone.join(", ") || "-"} -> ${added.join(", ") || "-"}`);
  }
  return lines;
}

const ours = registryPackages(readFileSync("Cargo.lock", "utf8"));
const theirs = registryPackages(
  execFileSync("git", ["-C", pdfcraft, "show", `${rev}:Cargo.lock`], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 }),
);

const moves = [];
const unmatched = [];
for (const [name, versions] of ours) {
  const all = theirs.get(name) ?? [];
  const upstream = all.map((v) => [v, parse(v)]).filter(([, p]) => p);
  for (const version of versions) {
    const mine = parse(version);
    if (!mine) continue;
    let best = null;
    for (const [v, p] of upstream) {
      if (compatible(mine, p) && newer(mine, p) && (!best || newer(best[1], p))) best = [v, p];
    }
    if (best) moves.push({ name, from: version, to: best[0] });
  }
  // A pre-release on either side isn't compared: listed where the two locks differ.
  const mineOnly = versions.filter((v) => !all.includes(v));
  const theirsOnly = all.filter((v) => !versions.includes(v));
  if ([...mineOnly, ...theirsOnly].some(preRelease)) unmatched.push(`  ${name}: ours ${versions.join(", ")}; pdfcraft's ${all.join(", ") || "-"}`);
}

if (unmatched.length > 0) {
  console.log(`Cargo.lock: pre-releases not compared with pdfcraft's lock, left as they are:\n${unmatched.join("\n")}`);
}
if (moves.length === 0) {
  console.log(`Cargo.lock: no crates.io release is behind pdfcraft's lock at ${rev}`);
  process.exit(0);
}
/** The version of `name` in Cargo.lock now in `from`'s semver range (a lock holds one per range), if any. */
function locked(name, from) {
  const range = parse(from);
  return (registryPackages(readFileSync("Cargo.lock", "utf8")).get(name) ?? []).find((v) => {
    const p = parse(v);
    return p && compatible(range, p);
  });
}

/** Asks cargo for one move; false when it refuses. */
function update(name, at, to) {
  try {
    execFileSync("cargo", ["update", "-p", `${name}@${at}`, "--precise", to], { stdio: "inherit" });
    return true;
  } catch {
    return false;
  }
}

let refused = [];
for (const move of moves) {
  const { name, from, to } = move;
  let at = from;
  if (!dryRun) {
    // A move before this one may have moved this package along (`toml` takes `toml_datetime`,
    // `serde` takes `serde_core`): look at the lock as it is now.
    const now = locked(name, from);
    if (now === undefined || !newer(parse(now), parse(to))) {
      console.log(`${name} ${from}: ${now ? `already at ${now}` : "no longer in Cargo.lock"}, moved by cargo with a package before it`);
      continue;
    }
    at = now;
  }
  console.log(`${dryRun ? "would move" : "moving"} ${name} ${at} -> ${to}`);
  if (dryRun) continue;
  if (!update(name, at, to)) refused.push(move);
}
// A move refused at its turn may have been made since, by a later move that took the package
// along (`futures-util` takes the `futures-macro` it pins), or may go through now that what held
// it back has moved: look again, and try again. Another pass only follows one in which a retry
// went through: a pass without one leaves the lock as its retries found it.
for (let moved = true; moved && refused.length > 0; ) {
  moved = false;
  const still = [];
  for (const move of refused) {
    const { name, from, to } = move;
    const now = locked(name, from);
    if (now === undefined || !newer(parse(now), parse(to))) {
      console.log(`${name} ${from}: refused at its turn, ${now ? `moved to ${now}` : "taken out of Cargo.lock"} by cargo with another package`);
      continue;
    }
    console.log(`moving ${name} ${now} -> ${to} (refused at its turn, tried again)`);
    if (update(name, now, to)) moved = true;
    else still.push(move);
  }
  refused = still;
}
if (!dryRun) {
  const changed = changes(ours, registryPackages(readFileSync("Cargo.lock", "utf8")));
  console.log(`Cargo.lock: ${changed.length} crates.io package(s) changed, with what cargo moved along:\n${changed.join("\n")}`);
}
if (refused.length > 0) {
  const lines = refused.map(({ name, from, to }) => `${name} ${locked(name, from) ?? from} -> ${to}`);
  console.error(`FAILED: cargo update refused ${refused.length} move(s):\n  ${lines.join("\n  ")}`);
  process.exit(1);
}
