#!/usr/bin/env node
// Which real past changes should a proposed design be judged against? Read-only: one pass over Git history.
//
//   node replay.mjs <path>... [--root <checkout>] [--since "24 months ago"] [--top <n>] [--max-files <n>] [--json]
//
// For the folders or files named, it lists the past changes that were most scattered: the ones that had to touch the
// most files, and the most files outside the named paths. Those are the changes the current structure made
// expensive. A design is better when the same changes, replayed against it by reading, would land in fewer places.
// It also reports how scattered a typical change was, and which outside files most often changed along with the
// named paths, which is coupling the code may not show.
//
// Limits. Commits touching more than --max-files files (default 40: formatting sweeps, renames, vendor updates) are
// left out. Merge commits are left out. A squash-merged feature counts as one change. History says what changed
// together, not why: read the commit before treating a pair as coupled. Replaying is done by the reader; this
// script only chooses the changes and measures how they landed in the structure as it was.
import path from "node:path";
import { UsageError, parseArgs, repoRoot, history, kindOf, languageOf, invokedDirectly } from "./lib/repo.mjs";

const SPEC = { root: "string", since: "string", top: "number", "max-files": "number", json: "boolean", help: "boolean" };
const USAGE = 'Usage: replay.mjs <path>... [--root <checkout>] [--since "24 months ago"] [--top <n>] [--max-files <n>] [--json]';

const median = (xs) => { if (!xs.length) return 0; const s = [...xs].sort((a, b) => a - b); return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2; };
const inScope = (file, scopes) => scopes.some((s) => s === "." || file === s || file.startsWith(s + "/"));

export function replay(root, { scopes, since = "24 months ago", top = 12, maxFiles = 40 }) {
  const all = history(root, { since, scopes });
  // `git log -- <paths>` lists only the files under those paths, so read each commit's full file list separately.
  const full = new Map(history(root, { since }).map((c) => [c.sha, c.files]));
  const changes = [];
  let skipped = 0;
  for (const c of all) {
    const files = (full.get(c.sha) || c.files).filter((f) => languageOf(f) && kindOf(f) !== "vendored");
    if (files.length > maxFiles) { skipped++; continue; }
    const inside = files.filter((f) => inScope(f, scopes)), outside = files.filter((f) => !inScope(f, scopes));
    if (!inside.length) continue;
    const dirs = new Set(files.map((f) => path.posix.dirname(f)));
    changes.push({ sha: c.sha.slice(0, 10), date: c.date, subject: c.subject, files: files.length, inside: inside.length, outside: outside.length, folders: dirs.size, list: files });
  }
  const partners = new Map();
  for (const c of changes) for (const f of c.list) if (!inScope(f, scopes)) partners.set(f, (partners.get(f) || 0) + 1);
  const scattered = [...changes].sort((a, b) => b.folders - a.folders || b.files - a.files).slice(0, top);
  return {
    tool: "replay", root, scopes, since,
    changesRead: changes.length, skippedAsSweeps: skipped,
    typical: { medianFiles: median(changes.map((c) => c.files)), medianFolders: median(changes.map((c) => c.folders)), shareLeavingScope: changes.length ? +(changes.filter((c) => c.outside > 0).length / changes.length).toFixed(2) : 0 },
    scattered,
    partners: [...partners.entries()].filter(([, n]) => n > 1).sort((a, b) => b[1] - a[1]).slice(0, top).map(([file, together]) => ({ file, together })),
  };
}

function render(r) {
  const out = [`replay: ${r.scopes.join(", ")} since ${r.since}`];
  out.push(`  ${r.changesRead} changes read${r.skippedAsSweeps ? `, ${r.skippedAsSweeps} left out as sweeps` : ""}`);
  if (!r.changesRead) { out.push("  No change touched these paths in that time. Use a longer --since, or judge designs against changes the user expects."); return out.join("\n"); }
  out.push(`  a typical change touched ${r.typical.medianFiles} files in ${r.typical.medianFolders} folders; ${Math.round(r.typical.shareLeavingScope * 100)}% of changes also touched code outside these paths`);
  out.push("", "Most scattered changes (replay each against a proposed design: where would it land?)");
  for (const c of r.scattered) {
    out.push(`  ${c.sha}  ${c.date}  ${c.files} files, ${c.folders} folders, ${c.outside} outside  ${c.subject.slice(0, 90)}`);
    for (const f of c.list.slice(0, 6)) out.push(`      ${f}`);
    if (c.list.length > 6) out.push(`      and ${c.list.length - 6} more`);
  }
  if (r.partners.length) {
    out.push("", "Outside files that changed along with these paths");
    for (const p of r.partners) out.push(`  ${String(p.together).padStart(4)} times  ${p.file}`);
  }
  out.push("", "Not shown", "  - why files changed together (read the commit)", "  - changes that should have touched a file and did not (a missed copy of a rule leaves no trace here)");
  return out.join("\n");
}

function main(argv) {
  const o = parseArgs(argv, SPEC);
  if (o.help) { console.log(USAGE); return 0; }
  if (!o._.length) throw new UsageError("Name at least one folder or file.");
  const root = repoRoot(path.resolve(o.root || "."));
  const scopes = o._.map((p) => path.relative(root, path.resolve(o.root || ".", p)).split(path.sep).join("/") || ".");
  for (const s of scopes) if (s.startsWith("..")) throw new UsageError(`${s} is outside the checkout at ${root}.`);
  const r = replay(root, { scopes, since: o.since || "24 months ago", top: o.top || 12, maxFiles: o["max-files"] || 40 });
  console.log(o.json ? JSON.stringify(r, null, 1) : render(r));
  return 0;
}

if (invokedDirectly(import.meta.url)) {
  try { process.exitCode = main(process.argv.slice(2)); }
  catch (error) {
    if (!(error instanceof UsageError)) throw error;
    console.error(`${error.message}\n${USAGE}`);
    process.exitCode = 2;
  }
}
