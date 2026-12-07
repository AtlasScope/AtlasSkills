#!/usr/bin/env node
// Where has change been expensive in this code? Read-only: it reads the tracked files of a Git checkout once and
// its history once. It runs nothing from the project and writes nothing.
//
//   node measure.mjs [path...] [--since "24 months ago"] [--top <n>] [--depth <n>] [--max-files <n>]
//                    [--root <checkout>] [--json]
//
// For the whole repository, or for the folders and files named, it reports:
//   areas      code and test lines per folder, and how many past changes touched each
//   hotspots   the code files that changed most often, weighted by their size
//   scattered  the past edits that had to touch the most folders for their size. Replay these against a proposed
//              design: where would each one land?
//   together   code files in different folders that keep changing in the same commits
//
// Limits. History says what changed together, not why: read a commit before calling two files coupled. A copy of a
// rule that a change should have touched and did not leaves no trace here. Commits touching more than --max-files
// source files (default 40: formatting sweeps, mass renames, vendor updates) and merge commits are left out. A
// squash-merged feature counts as one change, and a change of more than 500 lines is a feature, not an edit, so it
// is kept out of the scattered list while smaller ones exist. A renamed file loses the history under its old name. Code is
// recognised by file extension and tests by path, so a test folder with an unusual name counts as code. Tracked files
// under node_modules, vendor, third_party, dist and the like, minified files and generated ones are left out. Lines are
// physical lines. In a shallow clone only the fetched history is read, and the report says so.
import fs from "node:fs";
import path from "node:path";
import { UsageError, git, invokedDirectly, parseArgs, repoRoot } from "./lib/repo.mjs";

const SPEC = { root: "string", since: "string", top: "string", depth: "string", "max-files": "string", json: "boolean", help: "boolean" };
const USAGE = 'Usage: measure.mjs [path...] [--since "24 months ago"] [--top <n>] [--depth <n>] [--max-files <n>] [--root <checkout>] [--json]';

const CODE = new Set(("ts tsx mts cts js jsx mjs cjs py pyi go rs java kt kts scala sc cs fs fsx swift m mm c h cc cpp cxx hpp hh hxx "
  + "rb rake php ex exs erl hrl hs ml mli clj cljs cljc dart lua r jl sh bash zsh ps1 psm1 sql vue svelte zig pl pm groovy gradle tf").split(" "));
const VENDORED = /(^|\/)(node_modules|vendor|vendored|third[_-]party|bower_components|Pods|Carthage|\.venv|venv|dist|\.next|\.yarn)\/|\.min\.(js|css)$/;
const GENERATED = /(\.pb\.(go|cc|h)|_pb2(_grpc)?\.pyi?|\.g\.dart|\.generated\.[a-z]+|\.designer\.cs|\.gen\.[a-z]+)$/i;
const EDIT_LINES = 500;   // a change larger than this is a feature: it says little about what a small edit costs
const TEST = /(^|\/)(tests?|__tests__|specs?|e2e|testing|testdata|fixtures|__mocks__|__snapshots__|[^/]*Tests)\/|[._-](test|spec)s?\.[a-z0-9]+$|_test\.(go|py|rb|exs|c|cc|cpp)$|(^|\/)test_[^/]+\.py$|(Test|Tests|Spec|IT)\.(java|kt|cs|swift|scala|groovy)$/;

/** What a path is: "code", "test", or null for everything this report leaves out. */
export function kindOf(file) {
  if (VENDORED.test(file) || GENERATED.test(file)) return null;
  if (!CODE.has(path.posix.extname(file).slice(1).toLowerCase())) return null;
  return TEST.test(file) ? "test" : "code";
}

const dirOf = (file) => path.posix.dirname(file);
const within = (file, scopes) => !scopes.length || scopes.some((s) => file === s || file.startsWith(s + "/"));
const median = (xs) => { if (!xs.length) return 0; const s = [...xs].sort((a, b) => a - b); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const fmt = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");

function countLines(full) {
  let stat;
  try { stat = fs.lstatSync(full); } catch { return 0; }            // tracked, and deleted from the working tree
  if (!stat.isFile() || stat.size > 8 * 1024 * 1024) return 0;      // a symlink, a submodule, or too large to be source
  const buf = fs.readFileSync(full);
  let n = 0;
  for (let i = 0; i < buf.length; i++) if (buf[i] === 10) n++;
  return buf.length && buf[buf.length - 1] !== 10 ? n + 1 : n;
}

/** The folders or files named on the command line, as paths relative to the top of the checkout. */
export function scopesFrom(root, cwd, names) {
  const real = (p) => { try { return fs.realpathSync(p); } catch { return p; } };
  const out = [];
  for (const name of names) {
    // Resolve through the real spelling of the folder holding it, so a checkout reached by a symlink still matches,
    // and a file that no longer exists on disk can still be named for its history.
    const full = path.resolve(real(cwd), name);
    const rel = path.relative(root, path.join(real(path.dirname(full)), path.basename(full))).split(path.sep).join("/");
    if (rel === ".." || rel.startsWith("../") || path.isAbsolute(rel)) throw new UsageError(`${name} is outside the checkout at ${root}.`);
    if (rel === "") return [];
    out.push(rel);
  }
  return out;
}

/** The area a file belongs to: the folder `depth` levels below the scope that holds it, or below the top. */
function areaOf(file, scopes, depth) {
  const scope = scopes.filter((s) => file === s || file.startsWith(s + "/")).sort((a, b) => b.length - a.length)[0] || "";
  if (file === scope) return dirOf(file) === "." ? "(top level)" : dirOf(file);
  const rest = (scope ? file.slice(scope.length + 1) : file).split("/").slice(0, -1).slice(0, depth);
  const area = [scope, ...rest].filter(Boolean).join("/");
  return area || "(top level)";
}

export function measure(root, { scopes = [], since = "24 months ago", top = 12, depth = 1, maxFiles = 40 } = {}) {
  const tracked = git(root, ["-c", "core.quotepath=off", "ls-files", "-z"]).split("\0").filter(Boolean);
  const present = new Map();                                          // path -> { kind, lines }, source files only
  for (const file of tracked) {
    const kind = kindOf(file);
    if (kind) present.set(file, { kind, lines: within(file, scopes) ? countLines(path.join(root, file)) : 0 });
  }

  // One pass over history, for the whole repository: a change is judged by everything it touched, in scope or not.
  const log = git(root, ["-c", "core.quotepath=off", "log", "--no-merges", "--no-renames", `--since=${since}`, "-z", "--numstat", "--format=%x01%H%x02%cs%x02%s"], { allowFail: true }) || "";
  const changes = [];
  let sweeps = 0;
  for (const block of log.split("\x01")) {
    if (!block) continue;
    const [head, ...rest] = block.split("\0");
    const [sha, date, subject = ""] = head.split("\x02");
    const lines = new Map();                                          // path -> lines added and removed
    for (const row of rest) {
      const m = /^\n?(\d+|-)\t(\d+|-)\t([\s\S]+)$/.exec(row);
      if (m && kindOf(m[3])) lines.set(m[3], (lines.get(m[3]) || 0) + (Number(m[1]) || 0) + (Number(m[2]) || 0));
    }
    const files = [...lines.keys()];
    const inside = files.filter((f) => within(f, scopes));
    if (!inside.length) continue;
    if (files.length > maxFiles) { sweeps++; continue; }
    changes.push({
      sha: sha.slice(0, 10), date, subject, files, inside: inside.length, outside: files.length - inside.length,
      folders: new Set(files.map(dirOf)).size, lines: [...lines.values()].reduce((a, b) => a + b, 0),
    });
  }

  const touched = new Map();                                          // path -> number of changes
  const pairs = new Map();                                            // "a\0b" -> number of changes with both
  for (const c of changes) {
    for (const f of c.files) touched.set(f, (touched.get(f) || 0) + 1);
    const code = c.files.filter((f) => present.get(f)?.kind === "code").sort();
    for (let i = 0; i < code.length; i++) {
      for (let j = i + 1; j < code.length; j++) {
        if (dirOf(code[i]) === dirOf(code[j])) continue;
        if (!within(code[i], scopes) && !within(code[j], scopes)) continue;
        const key = `${code[i]}\0${code[j]}`;
        pairs.set(key, (pairs.get(key) || 0) + 1);
      }
    }
  }

  const areas = new Map();
  const area = (name) => { if (!areas.has(name)) areas.set(name, { area: name, codeFiles: 0, codeLines: 0, testFiles: 0, testLines: 0, changes: 0 }); return areas.get(name); };
  for (const [file, f] of present) {
    if (!within(file, scopes)) continue;
    const a = area(areaOf(file, scopes, depth));
    if (f.kind === "code") { a.codeFiles++; a.codeLines += f.lines; } else { a.testFiles++; a.testLines += f.lines; }
  }
  for (const c of changes) {
    const hit = new Set(c.files.filter((f) => within(f, scopes) && present.has(f)).map((f) => areaOf(f, scopes, depth)));
    for (const name of hit) area(name).changes++;
  }

  const hotspots = [...touched.entries()]
    .filter(([file, n]) => n > 1 && within(file, scopes) && present.get(file)?.kind === "code")
    .map(([file, n]) => ({ file, changes: n, lines: present.get(file).lines }))
    .sort((a, b) => b.changes * Math.sqrt(b.lines) - a.changes * Math.sqrt(a.lines) || (a.file < b.file ? -1 : 1))
    .slice(0, top);

  // Wide for their size: an edit of forty lines across eight folders says more about the structure than a feature.
  const wide = changes.filter((c) => c.folders > 1);
  const edits = wide.filter((c) => c.lines <= EDIT_LINES);
  const scattered = (edits.length ? edits : wide)
    .sort((a, b) => b.folders - a.folders || a.lines - b.lines || (a.sha < b.sha ? -1 : 1))
    .slice(0, top)
    .map(({ files, ...c }) => ({ ...c, files: files.length, list: files }));

  // Two changes together is the least that can be called a pattern; with more history, ask for three.
  const floor = changes.length >= 60 ? 3 : 2;
  const together = [...pairs.entries()].filter(([, n]) => n >= floor)
    .map(([key, n]) => { const [a, b] = key.split("\0"); return { a, b, together: n, aChanges: touched.get(a), bChanges: touched.get(b) }; })
    .sort((x, y) => y.together - x.together || y.together / Math.min(y.aChanges, y.bChanges) - x.together / Math.min(x.aChanges, x.bChanges) || (x.a + x.b < y.a + y.b ? -1 : 1))
    .slice(0, top);

  const sum = (key) => [...areas.values()].reduce((n, a) => n + a[key], 0);
  return {
    tool: "measure", root, scopes, since,
    shallow: (git(root, ["rev-parse", "--is-shallow-repository"], { allowFail: true }) || "").trim() === "true",
    size: { codeFiles: sum("codeFiles"), codeLines: sum("codeLines"), testFiles: sum("testFiles"), testLines: sum("testLines") },
    changesRead: changes.length, leftOutAsSweeps: sweeps,
    typical: {
      medianFiles: median(changes.map((c) => c.files.length)), medianFolders: median(changes.map((c) => c.folders)),
      shareLeavingScope: scopes.length && changes.length ? +(changes.filter((c) => c.outside > 0).length / changes.length).toFixed(2) : null,
    },
    areas: [...areas.values()].sort((a, b) => b.codeLines + b.testLines - (a.codeLines + a.testLines) || (a.area < b.area ? -1 : 1)),
    hotspots, scattered, together,
  };
}

function render(m, top) {
  const out = [`measure: ${m.root}${m.scopes.length ? ` (${m.scopes.join(", ")})` : ""}, changes since ${m.since}`];
  if (m.shallow) out.push("  This is a shallow clone: only the history that was fetched is read. `git fetch --unshallow` gets the rest.");
  out.push(`  ${fmt(m.size.codeLines)} lines of code in ${fmt(m.size.codeFiles)} files, ${fmt(m.size.testLines)} lines of tests in ${fmt(m.size.testFiles)} files`);
  out.push(`  ${fmt(m.changesRead)} changes read${m.leftOutAsSweeps ? `, ${m.leftOutAsSweeps} left out as sweeps` : ""}`);
  if (m.changesRead) {
    const leaving = m.typical.shareLeavingScope === null ? "" : `; ${Math.round(m.typical.shareLeavingScope * 100)}% of changes also touched code outside these paths`;
    out.push(`  a typical change touched ${m.typical.medianFiles} files in ${m.typical.medianFolders} folders${leaving}`);
  }

  out.push("", "Areas (largest first)");
  for (const a of m.areas.slice(0, Math.max(top, 20))) out.push(`  ${a.area.padEnd(40)} ${fmt(a.codeLines).padStart(8)} code ${fmt(a.testLines).padStart(8)} test ${String(a.changes).padStart(5)} changes`);
  if (m.areas.length > Math.max(top, 20)) out.push(`  and ${m.areas.length - Math.max(top, 20)} more (--json lists all; --depth sets how deep an area is)`);
  if (!m.areas.length) out.push("  no file in a recognised programming language under these paths");

  if (!m.changesRead) {
    out.push("", "No change touched this code in that time. Use a longer --since, or judge a design against changes the user expects.");
    return out.join("\n");
  }
  out.push("", "Hotspots (code that changed most, weighted by size)");
  for (const h of m.hotspots) out.push(`  ${String(h.changes).padStart(4)} changes ${fmt(h.lines).padStart(7)} lines  ${h.file}`);
  if (!m.hotspots.length) out.push("  none: no code file here changed more than once");

  out.push("", "Most scattered edits (replay each against a proposed design: where would it land?)");
  for (const c of m.scattered) {
    out.push(`  ${c.sha}  ${c.date}  ${fmt(c.lines)} lines across ${c.files} files in ${c.folders} folders${m.scopes.length ? `, ${c.outside} outside` : ""}  ${c.subject.slice(0, 80)}`);
    for (const f of c.list.slice(0, 6)) out.push(`      ${f}`);
    if (c.list.length > 6) out.push(`      and ${c.list.length - 6} more`);
  }
  if (!m.scattered.length) out.push("  none: every change stayed in one folder");

  out.push("", "Change together, from different folders (read both: is one rule written twice?)");
  for (const p of m.together) out.push(`  ${String(p.together).padStart(4)} times  ${p.a} (${p.aChanges})  and  ${p.b} (${p.bChanges})`);
  if (!m.together.length) out.push("  none found");
  return out.join("\n");
}

function count(value, fallback, name) {
  if (value === undefined) return fallback;
  const n = Number(value);
  if (!Number.isInteger(n) || n <= 0) throw new UsageError(`Option --${name} needs a whole number above zero, got "${value}".`);
  return n;
}

function main(argv) {
  const o = parseArgs(argv, SPEC);
  if (o.help) { console.log(USAGE); return 0; }
  const cwd = path.resolve(o.root || ".");
  const root = repoRoot(cwd);
  const top = count(o.top, 12, "top");
  const m = measure(root, {
    scopes: scopesFrom(root, cwd, o._), since: o.since || "24 months ago", top,
    depth: count(o.depth, 1, "depth"), maxFiles: count(o["max-files"], 40, "max-files"),
  });
  console.log(o.json ? JSON.stringify(m, null, 1) : render(m, top));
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
