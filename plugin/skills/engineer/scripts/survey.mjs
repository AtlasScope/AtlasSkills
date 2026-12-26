#!/usr/bin/env node
// Where in this codebase is change expensive or risky, and where would restructuring pay off? A ranked
// shortlist built from two things the repository already records: what changed together in Git, and what the
// code says it depends on. Read-only: one pass over Git history, the checkout's tracked files, nothing written.
//
//   node survey.mjs [path...] [--since <date|"12 months">] [--rev <rev>] [--top <n>] [--max-commit-files <n>]
//                   [--min-shared <n>] [--json] [--root <checkout>]
//
// Paths limit the survey to part of the repository. It measures, over first-parent history since --since:
//   1 hotspots         files that change often and are large or intricate (Tornhill; relative churn after Nagappan
//                      and Ball). Intricacy is indentation depth, which tracks complexity measures without a
//                      parser (Hindle et al. 2008). "Fix share" is the share of a file's commits whose subject
//                      reads like a fix.
//   2 hidden coupling  pairs that change together far more than their own change rates predict (history.mjs's
//                      lift) with no import, read, run or mention between them (structure.mjs, three steps)
//   3 dependency shape import cycles, widely imported files that also change often, and pass-through modules
//   4 duplicates       the same block, or the same exported name, defined in several files
//   5 knowledge risk   hotspots where one author made nearly every recent change (a note, not a finding)
// "Where to look first" then orders at most seven of these by how often the area changes times how tangled it is.
//
// Limits. Commits touching more than --max-commit-files files (default 40: formatting sweeps, renames) are left
// out of every count. Lock files, vendored and build folders, minified files, binaries, generated files and
// prose documents are not surveyed. History is pinned to --rev; file sizes and the import graph are read from
// the checkout, so they describe the checkout when it differs from --rev. Imports are worked out for JS and
// TypeScript; for Swift, which files name each other's declarations (swift.mjs, with modules from Xcode targets
// and the package layout), which feeds fan-in, "a test refers to it", hidden coupling and a module import table;
// Swift duplicates are identical function bodies and same-named top-level declarations, and a Swift pass-through
// is a type whose methods nearly all forward one call to the same property. Swift has no import cycles to find
// (modules cannot import each other in a loop). In other languages none of these are seen, and a pair can look
// uncoupled when it is not. Indentation misreads dense one-line code as simple.
// Not seen at all: runtime behavior, dynamic imports and reflection, consumers in other repositories, anything
// before the window. A file nobody changes is not a problem however ugly it is, and never ranks here.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { buildGraph, relations, generatedFiles, bodyRange, entryOf, repoName } from "./structure.mjs";
import { lift, generatedPaths } from "./history.mjs";
import { swiftFunctions, modulesOf } from "./swift.mjs";
import { xcodeModules } from "./xcode.mjs";

const P = path.posix;
const CODE = /\.(m?[jt]sx?|c[jt]s|py|rb|go|rs|java|kts?|swift|c|h|cc|cpp|hpp|cs|php|sh|bash|zsh|ps1|lua|scala|exs?|erl|clj|dart|vue|svelte|astro|sql|s?css|sass|less|html?)$/i;
const DOCUMENT = /\.(md|mdx|txt|rst|adoc)$/i;
const LOCK = /(^|\/)(package-lock\.json|npm-shrinkwrap\.json|yarn\.lock|pnpm-lock\.yaml|bun\.lockb?|go\.sum)$|\.lock$/i;
const VENDORED = /(^|\/)(node_modules|vendor|vendored|third[_-]party|bower_components|dist|build|out|coverage|\.next)\//;
const MINIFIED = /\.min\.(js|css)$|\.map$/i;
const BINARY = /\.(png|jpe?g|gif|webp|avif|ico|icns|svg|pdf|zip|gz|tgz|woff2?|ttf|otf|eot|mp[34]|mov|webm|wav|bin|exe|dll|so|dylib|wasm|psd|sketch|fig)$/i;
const GENERATED_HEAD = /\b(generated|do not edit|don't edit|auto-?generated)\b/i;
const LOOK_FIRST = 7;

function git(root, args) {
  return execFileSync("git", ["-c", "core.quotepath=false", ...args], { cwd: root, encoding: "utf8", maxBuffer: 1024 * 1024 * 1024, stdio: ["ignore", "pipe", "pipe"], env: { ...process.env, GIT_OPTIONAL_LOCKS: "0" } });
}

// ------------------------------------------------------------------------------------- small pure parts

/** "12 months" means "12 months ago"; anything else is handed to Git as a date. */
export const sinceDate = (s) => (/^\s*\d+\s*(day|week|month|year)s?\s*$/i.test(s) ? `${s.trim()} ago` : s);

/** Does a commit subject read like a fix? */
export const looksLikeFix = (subject) => /\b(fix|bug|hotfix|revert|regress)/i.test(subject || "");

/** Is this a test file or a test fixture, by folder or by name? */
export const isTest = (p) => /(^|\/)(tests?|__tests__|specs?|e2e|fixtures?|__fixtures__|__mocks__|testdata)\//i.test(p) || /[._-](test|spec|e2e)\.[^./]+$/i.test(p) || /(^|\/)test_[^/]+$/i.test(p)
  // Swift: a target folder named FooTests or FooUITests, or a file named FooTests.swift
  || /(^|\/)\w*[a-z0-9](UI)?Tests\//.test(p) || /[a-z0-9]Tests?\.swift$/.test(p);
const stem = (p) => P.basename(p).replace(/\.[^.]+$/, "").replace(/(?<=[a-z0-9])Tests?$/, "").replace(/[._-](test|spec|e2e)$/i, "").replace(/^test_/i, "").toLowerCase();

/**
 * A source file and its own test change together by design; that pairing is not hidden coupling. Its own test is
 * the one named after it, or any test that shared its commits: a browser or command-line test exercises code it
 * never imports.
 */
export const sourceAndTest = (a, b) => isTest(a) !== isTest(b);

/**
 * Size and intricacy of a file without parsing it: non-blank lines, and how deeply they are indented. One level
 * is a tab, or the file's own indent width (the narrowest indent it uses more than once).
 */
export function shape(text) {
  const widths = [], seen = new Map();
  let longest = 0, chars = 0, total = 0;
  for (const line of text.split("\n")) {
    total++;
    chars += line.length;
    if (!line.trim()) continue;
    const lead = /^[ \t]*/.exec(line)[0];
    const tabs = lead.split("\t").length - 1, spaces = lead.length - tabs;
    widths.push({ tabs, spaces, line: total });
    if (spaces) seen.set(spaces, (seen.get(spaces) || 0) + 1);
    longest = Math.max(longest, line.length);
  }
  const repeated = [...seen].filter(([, n]) => n > 1).map(([w]) => w);
  const unit = Math.min(8, Math.max(1, repeated.length ? Math.min(...repeated) : seen.size ? Math.min(...seen.keys()) : 4));
  let sum = 0, maxDepth = 0, deepestLine = 1;
  // A line can open at most one level more than the line before it. A bigger jump is a wrapped expression lined
  // up under its opening bracket, which is layout, not nesting.
  let before = 0, raw = 0;
  for (const w of widths) {
    const r = w.tabs + Math.floor(w.spaces / unit);
    const d = r === raw ? before : r > raw ? Math.min(r, before + 1) : Math.min(r, before);
    raw = r; before = d;
    sum += d;
    if (d > maxDepth) { maxDepth = d; deepestLine = w.line; }
  }
  const lines = widths.length;
  return { lines, maxDepth, meanDepth: lines ? Math.round((sum / lines) * 100) / 100 : 0, deepestLine, meanLength: total ? chars / total : 0, longest };
}

/** Groups of nodes that can all reach each other (Tarjan, without recursion). adj: Map<node, Iterable<node>>. */
export function stronglyConnected(adj) {
  const index = new Map(), low = new Map(), on = new Set(), stack = [], out = [];
  let n = 0;
  const next = (v) => [...(adj.get(v) || [])].sort();
  const enter = (v, work) => { index.set(v, n); low.set(v, n); n++; stack.push(v); on.add(v); work.push([v, next(v), 0]); };
  for (const start of [...adj.keys()].sort()) {
    if (index.has(start)) continue;
    const work = [];
    enter(start, work);
    while (work.length) {
      const frame = work[work.length - 1], v = frame[0];
      if (frame[2] < frame[1].length) {
        const w = frame[1][frame[2]++];
        if (!index.has(w)) enter(w, work);
        else if (on.has(w)) low.set(v, Math.min(low.get(v), index.get(w)));
        continue;
      }
      work.pop();
      if (work.length) { const p = work[work.length - 1][0]; low.set(p, Math.min(low.get(p), low.get(v))); }
      if (low.get(v) !== index.get(v)) continue;
      const comp = [];
      for (;;) { const w = stack.pop(); on.delete(w); comp.push(w); if (w === v) break; }
      if (comp.length > 1) out.push(comp.sort());
    }
  }
  return out.sort((a, b) => a[0].localeCompare(b[0]));
}

/** The shortest loop through the first member of a group, as [importer, imported] steps. */
function shortestCycle(comp, adj) {
  const members = new Set(comp), start = comp[0], prev = new Map([[start, null]]), queue = [start];
  for (let i = 0; i < queue.length; i++) {
    const v = queue[i];
    for (const w of [...(adj.get(v) || [])].sort()) {
      if (!members.has(w)) continue;
      if (w === start) {
        const steps = [[v, start]];
        for (let x = v; prev.get(x) !== null; x = prev.get(x)) steps.unshift([prev.get(x), x]);
        return steps;
      }
      if (!prev.has(w)) { prev.set(w, v); queue.push(w); }
    }
  }
  return [];
}

// ------------------------------------------------------------------------------------------- history

/** First-parent commits since a date, each with its author, subject and the lines it changed per file. One git log. */
export function readHistory(root, { rev = "HEAD", since = "12 months" } = {}) {
  const revision = git(root, ["rev-parse", "--verify", "--end-of-options", `${rev}^{commit}`]).trim();
  const shallow = git(root, ["rev-parse", "--is-shallow-repository"]).trim() === "true";
  const log = git(root, ["log", "--first-parent", "-m", "--no-renames", "--numstat", "-z", "--format=%x1e%H%x00%cI%x00%aN%x00%s%x00", `--since=${sinceDate(since)}`, revision, "--"]);
  const commits = [];
  for (const rec of log.split("\x1e").slice(1)) {
    const parts = rec.split("\0");
    const [sha, date, author, subject] = parts;
    const files = [];
    for (const raw of parts.slice(4)) {
      const m = /^(\d+|-)\t(\d+|-)\t([\s\S]+)$/.exec(raw.replace(/^\n+/, ""));
      if (m) files.push({ path: m[3], added: m[1] === "-" ? 0 : Number(m[1]), deleted: m[2] === "-" ? 0 : Number(m[2]) });
    }
    commits.push({ sha, date, author, subject, files });
  }
  const tree = git(root, ["ls-tree", "-r", "--name-only", "-z", revision]).split("\0").filter(Boolean);
  return { revision, shallow, since: sinceDate(since), commits, tree };
}

// ------------------------------------------------------------------------------------------ measures

const within = (p, t) => t === "" || (t.endsWith("/") ? p.startsWith(t) : p === t);
const round = (x, d = 2) => Math.round(x * 10 ** d) / 10 ** d;
const byPath = (a, b) => a.path.localeCompare(b.path);

/** Why a path is not surveyed, judged by its name alone, or null. */
export function skipReason(p, generated = new Set()) {
  if (LOCK.test(p)) return "lock";
  if (VENDORED.test(p)) return "vendored";
  if (MINIFIED.test(p)) return "minified";
  if (BINARY.test(p)) return "binary";
  if (generated.has(p) || /\.snap$/i.test(p)) return "generated";
  if (DOCUMENT.test(p)) return "documents";
  return null;
}

/**
 * Every measure, from a history (readHistory) and a structure graph (structure.mjs buildGraph). Pure apart from
 * reading tracked files through the graph. Lists are sorted and cut to `top`; totals say how many there were.
 */
export function measure(history, g, { paths = [], top = 10, maxCommitFiles = 40, minShared = 5, minFanIn = 5, generated = generatedFiles(g) } = {}) {
  for (const [name, v] of [["--top", top], ["--max-commit-files", maxCommitFiles], ["--min-shared", minShared]]) if (!Number.isInteger(v) || v < 1) throw new Error(`${name} must be a positive whole number`);
  const repo = g.repo;
  const inScope = (p) => !paths.length || paths.some((t) => within(p, t));

  // 1. The files worth measuring.
  const files = new Map(), skipped = { lock: 0, vendored: 0, minified: 0, binary: 0, generated: 0, documents: 0, missing: 0 };
  for (const p of [...history.tree].sort()) {
    if (!inScope(p)) continue;
    let why = skipReason(p, generated);
    const text = why ? null : repo.read(p);
    if (!why && text === null) why = repo.onDisk(p) ? "binary" : "missing";
    if (!why && GENERATED_HEAD.test(text.split("\n").slice(0, 6).join("\n")) && generated.has(p)) why = "generated";
    const s = why ? null : shape(text);
    if (s && (s.meanLength > 300 || (s.lines <= 3 && s.longest > 2000))) why = "minified";
    if (why) { skipped[why]++; continue; }
    files.set(p, { path: p, kind: CODE.test(p) ? "code" : "data", ...s, commits: 0, linesChanged: 0, fixCommits: 0, authors: new Map(), at: [] });
  }

  // 2. One pass over the commits: per-file counts and every pair that shared a commit.
  const eligible = [], excluded = [];
  for (const c of history.commits) (c.files.length > maxCommitFiles ? excluded : eligible).push(c);
  const pairs = new Map(), allAuthors = new Map(), counted = [];
  for (const c of eligible) {
    const mine = c.files.filter((f) => files.has(f.path));
    if (!mine.length) continue;
    const id = counted.push(c) - 1, fix = looksLikeFix(c.subject);
    allAuthors.set(c.author, (allAuthors.get(c.author) || 0) + 1);
    for (const f of mine) {
      const s = files.get(f.path);
      s.commits++;
      s.linesChanged += f.added + f.deleted;
      if (fix) s.fixCommits++;
      s.authors.set(c.author, (s.authors.get(c.author) || 0) + 1);
      s.at.push(id);
    }
    const names = mine.map((f) => f.path).sort();
    for (let i = 0; i < names.length; i++) for (let j = i + 1; j < names.length; j++) {
      const k = `${names[i]}\0${names[j]}`;
      pairs.set(k, (pairs.get(k) || 0) + 1);
    }
  }
  const N = counted.length;
  const changed = [...files.values()].filter((f) => f.commits > 0);
  const maxCommits = Math.max(1, ...changed.map((f) => f.commits));
  /** Commits that touched any of these files, counted once. */
  const touching = (list) => new Set(list.flatMap((p) => files.get(p)?.at || [])).size;
  const shasOf = (a, b) => { const other = new Set(files.get(b).at); return files.get(a).at.filter((i) => other.has(i)).slice(0, 6).map((i) => counted[i].sha); };

  // The import graph: who imports whom, and how many files import each file.
  const importEdge = new Map(), adj = new Map(), importers = new Map();
  for (const e of g.edges) {
    // Swift files in one module name each other freely, so "uses" counts toward how widely a file is relied on
    // but never toward a cycle: two files of one module referring to each other is how the language works.
    if ((e.kind !== "import" && e.kind !== "uses") || e.from === e.to) continue;
    if (!importers.has(e.from)) importers.set(e.from, new Set());
    importers.get(e.from).add(e.to);
    if (e.kind === "uses") continue;
    if (e.basis === "type-only import" || !files.has(e.from) || !files.has(e.to)) continue;
    const k = `${e.to}\0${e.from}`;
    if (!importEdge.has(k) || importEdge.get(k).line > e.line) importEdge.set(k, e);
    if (!adj.has(e.to)) adj.set(e.to, new Set());
    adj.get(e.to).add(e.from);
  }
  const fanIn = (p) => importers.get(p)?.size || 0;
  const tested = new Set();
  for (const e of g.edges) if (isTest(e.to) && !isTest(e.from)) tested.add(e.from);
  const testStems = new Set([...history.tree].filter(isTest).map(stem));
  // Python is outside the import graph: a test that imports a module by name refers to it.
  const pyTested = new Set();
  for (const t of history.tree) {
    if (!/\.py$/i.test(t) || !isTest(t)) continue;
    for (const m of (repo.read(t) || "").matchAll(/^[ \t]*(?:from[ \t]+([\w.]+)[ \t]+import[ \t]+([^\n#]+)|import[ \t]+([^\n#]+))/gm)) {
      for (const name of `${m[1] || ""},${m[2] || ""},${m[3] || ""}`.split(",")) {
        const mod = name.trim().split(/\s+as\s+/)[0].replace(/[()]/g, "").split(".").pop();
        if (mod) pyTested.add(mod.toLowerCase());
      }
    }
  }
  const hasTest = (p) => tested.has(p) || testStems.has(stem(p)) || (/\.py$/i.test(p) && pyTested.has(P.basename(p).replace(/\.py$/i, "").toLowerCase()))
    || /(^|\/)Package(@swift-[\d.]+)?\.swift$/.test(p); // a package manifest is not something a test refers to

  // Measure 1: hotspots. How often it changes, times how much there is to understand.
  const weight = (f) => f.lines * (1 + f.meanDepth);
  const hot = changed.filter((f) => f.kind === "code" && f.commits >= 2 && f.lines > 0).map((f) => ({ f, raw: f.commits * weight(f) })).sort((a, b) => b.raw - a.raw || byPath(a.f, b.f));
  const maxWeight = Math.max(1, ...hot.map((h) => weight(h.f)));
  const hotspot = (h) => ({
    path: h.f.path, anchor: `${h.f.path}:${h.f.deepestLine}`, score: Math.round((100 * h.raw) / hot[0].raw), commits: h.f.commits, linesChanged: h.f.linesChanged,
    relativeChurn: round(h.f.linesChanged / h.f.lines), lines: h.f.lines, maxDepth: h.f.maxDepth, meanDepth: h.f.meanDepth, authors: h.f.authors.size,
    fixCommits: h.f.fixCommits, fixShare: round(h.f.fixCommits / h.f.commits), fanIn: fanIn(h.f.path), tested: hasTest(h.f.path),
  });
  const hotspots = hot.slice(0, top).map(hotspot).map((h, i) => ({ id: `h${i + 1}`, ...h }));

  // Measure 2: hidden coupling. Together far more than their own rates predict, and nothing in the code says why.
  const dropped = { sourceAndTest: 0, linked: 0 };
  const candidates = [];
  for (const [k, shared] of pairs) {
    if (shared < minShared) continue;
    const [a, b] = k.split("\0"), fa = files.get(a), fb = files.get(b);
    const l = lift(shared, fa.commits, fb.commits, N), either = fa.commits + fb.commits - shared;
    if (l < 2 || shared / either < 0.5) continue;
    candidates.push({ a, b, shared, either, aCommits: fa.commits, bCommits: fb.commits, counted: N, lift: round(l), strength: round(shared / either) });
  }
  candidates.sort((x, y) => y.strength - x.strength || y.shared - x.shared || x.a.localeCompare(y.a) || x.b.localeCompare(y.b));
  const links = new Map(), coupling = [];
  for (const c of candidates) {
    if (sourceAndTest(c.a, c.b)) { dropped.sourceAndTest++; continue; }
    if (!links.has(c.a)) links.set(c.a, relations(g, [c.a], 3));
    if (links.get(c.a).get(c.b)) { dropped.linked++; continue; }
    coupling.push(c);
  }
  const couplingTotal = coupling.length;
  const couplingTop = coupling.slice(0, top).map((c, i) => ({ id: `c${i + 1}`, ...c, commits: shasOf(c.a, c.b) }));

  // Measure 3: dependency shape.
  const cycles = stronglyConnected(adj).map((comp) => {
    const steps = shortestCycle(comp, adj).map(([from, to]) => {
      const e = importEdge.get(`${from}\0${to}`), names = (e.names || []).map((n) => n.imported);
      return { importer: from, imported: to, at: `${from}:${e.line}`, names, whole: !names.length || names.includes("*") };
    });
    // the cheapest place to cut: the step that brings in the fewest names; between equals, the one where the more widely used file reaches back
    const cost = (s) => (s.whole ? 1e6 : s.names.length) * 1000 - fanIn(s.importer);
    const cut = [...steps].sort((x, y) => cost(x) - cost(y) || x.at.localeCompare(y.at))[0];
    return { files: comp, size: comp.length, commits: touching(comp), edges: steps, breakAt: cut?.at ?? null, breakNames: cut && !cut.whole ? cut.names : [], breakImported: cut?.imported ?? null };
  }).sort((a, b) => b.commits - a.commits || b.size - a.size || a.files[0].localeCompare(b.files[0]));
  const cyclesTop = cycles.slice(0, top).map((c, i) => ({ id: `y${i + 1}`, ...c }));

  const busy = changed.map((f) => f.commits).sort((a, b) => a - b);
  const busyLine = Math.max(3, busy[Math.floor(busy.length * 0.75)] || 0);
  const foundations = changed.filter((f) => fanIn(f.path) >= minFanIn && f.commits >= busyLine)
    .map((f) => ({ path: f.path, fanIn: fanIn(f.path), commits: f.commits, importers: [...importers.get(f.path)].sort().slice(0, 5), tested: hasTest(f.path) }))
    .sort((a, b) => b.fanIn * b.commits - a.fanIn * a.commits || byPath(a, b));
  const maxFanIn = Math.max(1, ...foundations.map((f) => f.fanIn));
  const foundationsTop = foundations.slice(0, top).map((f, i) => ({ id: `f${i + 1}`, ...f }));

  const passThrough = [];
  for (const [file, info] of g.code) {
    if (!files.has(file) || /\.html?$/i.test(file) || isTest(file) || entryOf(repo, file)) continue;
    const local = new Map(), to = new Map();
    let total = 0, line = 0;
    const add = (target, n, at) => { to.set(target, (to.get(target) || 0) + n); if (!line) line = at; };
    for (const e of g.edges) {
      if (e.kind !== "import" || e.to !== file) continue;
      if (e.basis === "re-export") { const n = Math.max(1, (e.names || []).length); total += n; add(e.from, n, e.line); }
      else for (const nm of e.names || []) if (nm.local) local.set(nm.local, e.from);
    }
    const mine = info.defs.filter((d) => d.exported);
    for (const d of mine) {
      total++;
      const r = bodyRange(info.toks, d.at);
      if (!r || r[1] - r[0] > 30) continue;
      // forwarding: the body is little more than "= other", "=> other(...)" or "return other(...)"
      for (let k = r[0] + 1; k <= r[1]; k++) {
        const t = info.toks[k];
        if (t.t !== "id" || !local.has(t.v) || !["=", "=>", "return"].includes(info.toks[k - 1].v)) continue;
        add(local.get(t.v), 1, d.line);
        break;
      }
    }
    const best = [...to].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];
    const f = files.get(file);
    if (!best || best[1] / total < 0.8 || f.lines > 80 || info.defs.filter((d) => !d.exported).length > 2) continue;
    passThrough.push({ path: file, at: `${file}:${line}`, target: best[0], forwarded: best[1], exports: total, importers: fanIn(file), commits: f.commits });
  }
  // Swift: a type whose methods are, nearly all, one call on the same stored property
  const swiftFns = new Map();
  for (const file of g.swift.keys()) if (files.has(file)) swiftFns.set(file, swiftFunctions(repo.read(file) || ""));
  for (const [file, fns] of swiftFns) {
    if (isTest(file)) continue;
    const byType = new Map();
    for (const fn of fns) {
      if (!fn.type || fn.name === "init" || fn.access === "private" || fn.access === "fileprivate") continue;
      const k = `${fn.type.kind} ${fn.type.name}:${fn.type.line}`;
      if (!byType.has(k)) byType.set(k, { type: fn.type, fns: [] });
      byType.get(k).fns.push(fn);
    }
    for (const { type, fns: list } of byType.values()) {
      const to = new Map();
      for (const fn of list) if (fn.forwards) to.set(fn.forwards, (to.get(fn.forwards) || 0) + 1);
      const best = [...to].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];
      if (list.length < 3 || !best || best[1] / list.length < 0.8) continue;
      passThrough.push({ path: file, at: `${file}:${type.line}`, target: `its \`${best[0]}\` property`, swift: `${type.kind} ${type.name}`, forwarded: best[1], exports: list.length, importers: fanIn(file), commits: files.get(file).commits });
    }
  }
  passThrough.sort((a, b) => b.commits - a.commits || b.importers - a.importers || byPath(a, b));
  const passTop = passThrough.slice(0, top).map((p, i) => ({ id: `p${i + 1}`, ...p }));

  // Measure 4: the same block, or the same exported name, defined in several files.
  const blocks = new Map(), names = new Map();
  for (const [file, info] of g.code) {
    if (!files.has(file) || isTest(file)) continue;
    const convention = entryOf(repo, file) !== null;
    let depth = 0, k = 0;
    const depthAt = [];
    for (const t of info.toks) { if (t.t === "p" && "})]".includes(t.v) && t.v.length === 1) depth--; depthAt[k++] = depth; if (t.t === "p" && "{([".includes(t.v) && t.v.length === 1) depth++; }
    for (const d of info.defs) {
      if (depthAt[d.at] !== 0) continue;
      const r = bodyRange(info.toks, d.at);
      const size = r ? r[1] - r[0] : 0;
      const key = r ? crypto.createHash("sha1").update(info.toks.slice(r[0], r[1] + 1).map((t) => `${t.t}:${t.v}`).join("\u0001")).digest("hex") : null;
      if (d.exported && d.name.length >= 6 && !convention) { if (!names.has(d.name)) names.set(d.name, []); names.get(d.name).push({ path: file, line: d.line, size, key }); }
      if (size < 50 || info.toks[r[1]].line - d.line < 4) continue;
      if (!blocks.has(key)) blocks.set(key, []);
      blocks.get(key).push({ path: file, line: d.line, name: d.name, size });
    }
  }
  // Swift: function and initializer bodies, and top-level declarations of one name in several modules
  for (const [file, fns] of swiftFns) {
    if (isTest(file)) continue;
    for (const fn of fns) {
      if (fn.size < 50 || fn.endLine - fn.line < 4) continue;
      const key = crypto.createHash("sha1").update(fn.body).digest("hex");
      if (!blocks.has(key)) blocks.set(key, []);
      blocks.get(key).push({ path: file, line: fn.line, name: fn.type ? `${fn.type.name}.${fn.name}` : fn.name, size: fn.size });
    }
    for (const d of g.swift.get(file).decls) if (d.name.length >= 6) { if (!names.has(d.name)) names.set(d.name, []); names.get(d.name).push({ path: file, line: d.line, size: 0, key: null }); }
  }
  const imports = (a, b) => importers.get(b)?.has(a);
  // one finding per set of files: three copies of a module are one thing to fix, not forty
  const blockSets = new Map(), nameSets = new Map(), covered = new Set();
  const where = (list) => list.map((x) => `${x.path}:${x.line}`);
  for (const places of blocks.values()) {
    const distinct = [...new Map(places.map((x) => [x.path, x])).values()].sort(byPath);
    if (distinct.length < 2) continue;
    const key = distinct.map((x) => x.path).join("\0");
    if (!blockSets.has(key)) blockSets.set(key, { kind: "block", files: distinct.map((x) => x.path), blocks: [] });
    const label = [...new Set(distinct.map((x) => x.name))];
    if (label.length === 1) covered.add(`${label[0]}\0${key}`);
    blockSets.get(key).blocks.push({ name: label.join(" / "), tokens: distinct[0].size, at: where(distinct) });
  }
  for (const [name, places] of names) {
    // a file that imports another definition of the name wraps it; that is not a second definition
    const distinct = [...new Map(places.map((x) => [x.path, x])).values()].filter((x, _, all) => !all.some((y) => y !== x && imports(x.path, y.path))).sort(byPath);
    const key = distinct.map((x) => x.path).join("\0");
    // files already reported as copies of each other repeat their small definitions too; that is the same finding
    if (distinct.length < 2 || covered.has(`${name}\0${key}`) || blockSets.has(key)) continue;
    if (!nameSets.has(key)) nameSets.set(key, { kind: "name", files: distinct.map((x) => x.path), names: [] });
    nameSets.get(key).names.push({ name, sameText: distinct.every((x) => x.key && x.key === distinct[0].key), at: where(distinct) });
  }
  const duplicates = [];
  for (const d of blockSets.values()) {
    d.blocks.sort((x, y) => y.tokens - x.tokens || x.name.localeCompare(y.name));
    const tokens = d.blocks.reduce((n, x) => n + x.tokens, 0);
    duplicates.push({ kind: "block", files: d.files, count: d.blocks.length, tokens, size: tokens * (d.files.length - 1), largest: d.blocks.slice(0, 3), commits: touching(d.files) });
  }
  for (const d of nameSets.values()) {
    d.names.sort((x, y) => x.name.localeCompare(y.name));
    duplicates.push({ kind: "name", files: d.files, count: d.names.length, tokens: 0, size: 0, largest: d.names.slice(0, 3), commits: touching(d.files) });
  }
  duplicates.sort((a, b) => b.size - a.size || b.count - a.count || b.files.length - a.files.length || a.files[0].localeCompare(b.files[0]));
  const few = Math.min(top, 5);
  const duplicatesTop = duplicates.slice(0, few).map((d, i) => ({ id: `d${i + 1}`, ...d }));

  // Swift modules: which module imports which, and how much of it the importing files are seen to use
  const xmods = xcodeModules(g.xcode || []), projectModules = new Set();
  const modOf = (f) => modulesOf(f, xmods);
  for (const f of g.swift.keys()) for (const m of modOf(f) || []) projectModules.add(m);
  const modPairs = new Map();
  for (const [file, scan] of g.swift) {
    if (!files.has(file)) continue;
    for (const imp of scan.imports) {
      if (!projectModules.has(imp.module)) continue;
      for (const m of modOf(file) || ["(no module)"]) {
        if (m === imp.module) continue;
        const k = `${m}\0${imp.module}`;
        if (!modPairs.has(k)) modPairs.set(k, { from: m, to: imp.module, files: new Set(), using: new Set(), testable: false, tests: true });
        const x = modPairs.get(k);
        x.files.add(file);
        if (imp.testable) x.testable = true;
        if (!isTest(file)) x.tests = false;
      }
    }
  }
  for (const e of g.edges) {
    if (e.kind !== "uses" || !/import (\w+)$/.test(e.basis)) continue;
    const to = /import (\w+)$/.exec(e.basis)[1];
    for (const m of modOf(e.to) || ["(no module)"]) modPairs.get(`${m}\0${to}`)?.using.add(e.to);
  }
  const moduleImports = [...modPairs.values()].map((x) => ({ from: x.from, to: x.to, files: x.files.size, using: x.using.size, testable: x.testable, testsOnly: x.tests, unused: [...x.files].filter((f) => !x.using.has(f)).sort() }))
    .sort((a, b) => a.testsOnly - b.testsOnly || a.from.localeCompare(b.from) || a.to.localeCompare(b.to));

  // Measure 5: knowledge risk, only where it says something the whole repository does not already say.
  const lead = [...allAuthors].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];
  const oneVoice = !lead || allAuthors.size === 1 || lead[1] / N >= 0.9;
  const knowledge = oneVoice ? [] : hot.slice(0, top).map(({ f }) => {
    const [author, n] = [...f.authors].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];
    return { path: f.path, author, commits: f.commits, byAuthor: n, share: round(n / f.commits) };
  }).filter((x) => x.commits >= 4 && x.share >= 0.9).map((x, i) => ({ id: `k${i + 1}`, ...x }));
  const knowledgeNote = !lead ? "No commits in this window."
    : oneVoice ? `${lead[0]} made ${lead[1]} of the ${N} counted commits, so per-file authorship adds nothing here: the whole area rests on one author.`
    : knowledge.length ? "One author made nearly every recent change to these hotspots. That is a note about who can review and explain them, not a defect in the code."
    : "No hotspot rests on a single author in this window.";

  // Where to look first: how often the area changes (0 to 1) times how tangled it is (0 to 1).
  const pct = (x) => `${Math.round(x * 100)}%`;
  const num = (n) => n.toLocaleString("en-US");
  const entries = [];
  const cyc = new Map(), found = new Map(foundationsTop.map((f) => [f.path, f])), known = new Map(knowledge.map((k) => [k.path, k]));
  for (const c of cyclesTop) for (const p of c.files) if (!cyc.has(p)) cyc.set(p, c);
  for (const h of hotspots) {
    const f = files.get(h.path), measures = ["hotspot"], because = [];
    const tangle = Math.max(weight(f) / maxWeight, found.has(h.path) ? found.get(h.path).fanIn / maxFanIn : 0);
    const big = h.lines >= 300 || h.maxDepth >= 6;
    let what = `${h.path} changed in ${h.commits} of ${N} commits and is ${big ? "large or deeply nested" : "small for how often it changes"} (${num(h.lines)} lines, nesting up to ${h.maxDepth})`;
    if (h.fixCommits >= 2 && h.fixShare >= 0.3) what += `, with ${pct(h.fixShare)} of those commits reading as fixes`;
    if (found.has(h.path)) { measures.push("unstable foundation"); because.push(`${h.fanIn} files import it`); }
    if (cyc.has(h.path)) { measures.push("import cycle"); because.push(`it sits in an import cycle (${cyc.get(h.path).id})`); }
    if (known.has(h.path)) { measures.push("knowledge risk"); because.push(`${known.get(h.path).author} made ${pct(known.get(h.path).share)} of its changes`); }
    if (because.length) what += `; ${because.join(", ")}`;
    const advice = isTest(h.path) ? "find out why the tests need editing this often; they may be tied to details of the code instead of what it does"
      : `${big ? "split it along the reasons it changes" : "move the part that keeps changing out of it"}${h.tested ? "" : ", and add a test seam before changing it, since no test file refers to it"}`;
    entries.push({ kind: "hotspot", payoff: (h.commits / maxCommits) * tangle, sentence: `${what}: ${advice}.`, anchors: [h.anchor], measures, findings: [h.id, ...(found.has(h.path) ? [found.get(h.path).id] : []), ...(known.has(h.path) ? [known.get(h.path).id] : [])] });
  }
  const isHot = new Set(hotspots.map((h) => h.path));
  for (const f of foundationsTop) {
    if (isHot.has(f.path)) continue;
    entries.push({ kind: "foundation", payoff: (f.commits / maxCommits) * (f.fanIn / maxFanIn), sentence: `${f.fanIn} files import ${f.path} and it changed in ${f.commits} of ${N} commits, so each change reaches all of them: split the part that keeps changing from the part others rely on${f.tested ? "" : ", and add a test seam before changing it"}.`, anchors: [f.path, ...f.importers.slice(0, 2)], measures: ["unstable foundation"], findings: [f.id] });
  }
  // pairs that share a file are one cluster: three manifests bumped together are one thing to name, not three
  const group = new Map();
  const find = (x) => { while (group.get(x) !== x) x = group.get(x); return x; };
  for (const c of couplingTop) { for (const p of [c.a, c.b]) if (!group.has(p)) group.set(p, p); group.set(find(c.a), find(c.b)); }
  const clusters = new Map();
  for (const c of couplingTop) { const k = find(c.a); if (!clusters.has(k)) clusters.set(k, []); clusters.get(k).push(c); }
  for (const list of clusters.values()) {
    const c = list[0], members = [...new Set(list.flatMap((x) => [x.a, x.b]))].sort();
    const what = members.length === 2 ? `${c.a} and ${c.b} changed together in ${c.shared} of the ${c.either} commits that touched either, yet neither refers to the other`
      : `${members.length} files keep changing together though none refers to another (${members.slice(0, 3).join(", ")}${members.length > 3 ? ", ..." : ""}; the closest pair in ${c.shared} of the ${c.either} commits that touched either)`;
    entries.push({ kind: "coupling", payoff: (c.shared / maxCommits) * c.strength, sentence: `${what}: give the coupling a name (one shared module or source they all use, or an explicit reference), or merge them.`, anchors: members, measures: ["hidden coupling"], findings: list.map((x) => x.id) });
  }
  for (const c of cyclesTop) {
    const names = c.breakNames.length ? `, which brings in only ${c.breakNames.slice(0, 3).join(", ")}${c.breakNames.length > 3 ? ", ..." : ""}` : "";
    entries.push({ kind: "cycle", payoff: Math.min(1, c.commits / maxCommits) * Math.min(1, 0.5 + 0.1 * (c.size - 2)), sentence: `${c.size === 2 ? `${c.files[0]} and ${c.files[1]} import each other` : `${c.size} files import each other in a loop (${c.files.slice(0, 3).join(", ")}${c.size > 3 ? ", ..." : ""})`}, so none can be changed or tested alone: break the cycle at ${c.breakAt}${names}, for example by moving what it needs into a module both sides import.`, anchors: c.edges.map((e) => e.at), measures: ["import cycle"], findings: [c.id] });
  }
  for (const d of duplicatesTop) {
    const what = d.kind === "block" ? `${d.count === 1 ? "The same block" : `${d.count} identical blocks`} (${num(d.tokens)} tokens; the largest is ${d.largest[0].name}) ${d.count === 1 ? "is" : "are"} repeated across ${d.files.length} files`
      : `${d.files.length} files each export their own ${d.largest.map((x) => x.name).join(", ")}${d.count > 3 ? ", ..." : ""}`;
    entries.push({ kind: "duplicate", payoff: Math.min(1, d.commits / maxCommits) * (d.kind === "block" ? Math.min(1, d.size / 400) : 0.2), sentence: `${what}, so a fix to one copy can miss the others: merge them into one module the others import, or, if the copies are deliberate, have one script keep them in step.`, anchors: d.largest[0].at, measures: ["duplicated definition"], findings: [d.id] });
  }
  for (const p of passTop) {
    if (p.swift) { entries.push({ kind: "pass-through", payoff: (p.commits / maxCommits) * 0.3, sentence: `${p.swift} in ${p.path} forwards ${p.forwarded} of its ${p.exports} methods to ${p.target} and changed in ${p.commits} commits: a candidate for removal unless it isolates a vendor, a permission or a test seam (a heuristic; read it).`, anchors: [p.at], measures: ["pass-through module"], findings: [p.id] }); continue; }
    entries.push({ kind: "pass-through", payoff: (p.commits / maxCommits) * 0.3, sentence: `${p.path} mostly passes on what ${p.target} exports (${p.forwarded} of ${p.exports} exports) and still changed in ${p.commits} commits: a candidate for removal, pointing its ${p.importers} importer(s) at ${p.target} (a heuristic; check what else it does).`, anchors: [p.at, p.target], measures: ["pass-through module"], findings: [p.id] });
  }
  // At most three of one kind, so seven hotspots cannot crowd out a cycle or a hidden pair; then strictly by payoff.
  const taken = new Map();
  const lookFirst = entries.filter((e) => e.payoff > 0).sort((a, b) => b.payoff - a.payoff || a.anchors[0].localeCompare(b.anchors[0]))
    .filter((e) => { const n = taken.get(e.kind) || 0; taken.set(e.kind, n + 1); return n < 3; }).slice(0, LOOK_FIRST)
    .map((e, i) => ({ rank: i + 1, payoff: Math.max(1, Math.round(e.payoff * 100)), sentence: e.sentence, anchors: e.anchors, measures: e.measures, findings: e.findings }));

  const dates = history.commits.map((c) => c.date).sort();
  return {
    scope: paths,
    window: { since: history.since, commits: history.commits.length, counted: N, unsurveyedOnly: eligible.length - N, authors: allAuthors.size, oldest: dates[0] ?? null, newest: dates.at(-1) ?? null, excluded: excluded.map((c) => ({ sha: c.sha, files: c.files.length, subject: c.subject })) },
    files: { surveyed: files.size, changed: changed.length, skipped },
    options: { top, maxCommitFiles, minShared, minFanIn },
    lookFirst,
    hotspots, hotspotsTotal: hot.length,
    coupling: couplingTop, couplingTotal, couplingDropped: dropped,
    cycles: cyclesTop, cyclesTotal: cycles.length,
    foundations: foundationsTop, foundationsTotal: foundations.length,
    passThrough: passTop, passThroughTotal: passThrough.length,
    moduleImports,
    duplicates: duplicatesTop, duplicatesTotal: duplicates.length,
    knowledge: { note: knowledgeNote, files: knowledge },
  };
}

// --------------------------------------------------------------------------------------------- report

const short = (s) => s.slice(0, 7);
const CANNOT_SEE = "What this survey cannot see: what the program does when it runs; dynamic imports, reflection and anything wired up by a framework or by configuration; imports in languages other than JavaScript, TypeScript and Swift (Swift links, duplicate bodies and pass-through types are read from the text without compiling: members reached through a value, protocol conformances, overloads, macros and #if branches are not followed); code in other repositories that depends on this one; and anything that happened before the window. Co-change describes this sample of commits and never shows that one change caused another. A file nobody changes is not a problem however ugly it is, so it does not rank here.";

/** The measures as a report with stated limits and an evidence block bundle.mjs accepts. */
export function report(root, history, m, g) {
  const moved = g.repo.head !== history.revision || g.repo.changed > 0;
  const skipped = Object.entries(m.files.skipped).filter(([, n]) => n).map(([k, n]) => `${n} ${k}`).join(", ");
  const limits = [
    `First-parent history since ${m.window.since}${m.window.oldest ? ` (${m.window.oldest.slice(0, 10)} to ${m.window.newest.slice(0, 10)})` : ""}: ${m.window.commits} commits read, ${m.window.counted} counted.`,
    history.shallow ? "This is a shallow clone: only the commits it holds were read." : "",
    `${m.window.excluded.length} commit(s) touching more than ${m.options.maxCommitFiles} files were left out of every count.`,
    `${m.files.surveyed} files surveyed${skipped ? `; not surveyed: ${skipped}` : ""}.`,
    moved ? "File sizes and the import graph come from the checkout, which differs from the surveyed revision (another commit, or uncommitted edits)." : "File sizes and the import graph come from the checkout, which matches the surveyed revision.",
    "Each commit is one observed change set; squash merges hide the steps inside a pull request, and renames are not followed. Line counts leave out blank lines, so they run a little under what a line counter reports. Intricacy is indentation depth, which misreads dense one-line code as simple. Pass-through modules and duplicated names are heuristics: candidates to open, not verdicts.",
    CANNOT_SEE,
  ].filter(Boolean).join(" ");
  const subjects = new Map();
  const subj = (p) => { const key = p.replace(/:\d+$/, ""); if (!subjects.has(key)) subjects.set(key, { kind: "file", key, label: P.basename(key) }); return key; };
  const observations = [];
  const add = (id, kind, locator, paths, summary, details) => observations.push({ id, locator, subjects: [...new Set(paths.map(subj))], kind: `survey:${kind}`, summary, details });
  for (const h of m.hotspots) add(h.id, "hotspot", h.anchor, [h.path], `${h.path} changed in ${h.commits} of ${m.window.counted} counted commits; ${h.lines} lines, nesting up to ${h.maxDepth}; ${h.fixCommits} of those commits read as fixes`, h);
  for (const c of m.coupling) add(c.id, "hidden-coupling", `${short(history.revision)}: ${c.commits.map(short).join(" ")}`, [c.a, c.b], `${c.a} and ${c.b} changed together in ${c.shared} of the ${c.either} commits that touched either (${c.lift} times what their separate rates predict); no import, read, run or mention found between them`, c);
  for (const c of m.cycles) add(c.id, "import-cycle", c.edges.map((e) => e.at).join(", ").slice(0, 900), c.files, `${c.files.join(", ")} import each other in a loop`, c);
  for (const f of m.foundations) add(f.id, "unstable-foundation", f.path, [f.path], `${f.fanIn} files import ${f.path}, which changed in ${f.commits} commits`, f);
  for (const p of m.passThrough) add(p.id, "pass-through", p.at, [p.path, p.target], `${p.path} passes on ${p.forwarded} of its ${p.exports} exports from ${p.target} (heuristic)`, p);
  for (const d of m.duplicates) add(d.id, "duplicate", d.largest[0].at.join(", ").slice(0, 900), d.files, d.kind === "block" ? `${d.count} identical block(s), ${d.tokens} tokens, repeated across ${d.files.join(", ")}` : `${d.files.join(", ")} each export their own ${d.largest.map((x) => x.name).join(", ")}`, d);
  for (const k of m.knowledge.files) add(k.id, "knowledge", k.path, [k.path], `${k.author} made ${k.byAuthor} of the ${k.commits} commits to ${k.path}`, k);
  return {
    tool: "survey",
    repository: repoName(root),
    revision: history.revision,
    targets: m.scope.length ? m.scope : ["the whole repository"],
    ...m,
    shallow: history.shallow,
    cannotSee: CANNOT_SEE,
    coverage: limits,
    evidence: {
      scope: "repository-history",
      method: `survey.mjs read first-parent commits since ${m.window.since} from ${history.revision} with one git log --numstat, counted changes per file and per pair of files, and compared them with the import, read, run and mention relationships structure.mjs finds in the checkout. Nothing was executed.`,
      limits,
      subjects: [...subjects.values()],
      observations,
    },
  };
}

export function toText(r) {
  const out = [], pct = (x) => `${Math.round(x * 100)}%`, num = (n) => n.toLocaleString("en-US");
  const shown = (list, total) => (total > list.length ? `top ${list.length} of ${total}` : `${total}`);
  const w = r.window;
  out.push(`Survey of ${r.targets.join(", ")} · ${r.repository} at ${short(r.revision)} (first parent, since ${w.since}${w.oldest ? `: ${w.oldest.slice(0, 10)} to ${w.newest.slice(0, 10)}` : ""})`);
  out.push(`${w.counted} of ${w.commits} commits counted${w.unsurveyedOnly ? ` (${w.unsurveyedOnly} touched only files that are not surveyed, such as documents, images and lockfiles)` : ""}${w.excluded.length ? ` (${w.excluded.length} touched more than ${r.options.maxCommitFiles} files and were left out: ${w.excluded.slice(0, 6).map((c) => short(c.sha)).join(", ")}${w.excluded.length > 6 ? ", ..." : ""})` : ""}; ${num(r.files.surveyed)} files surveyed, ${num(r.files.changed)} of them changed in the window.`);
  out.push("", "Where to look first (ordered by how often the area changes times how tangled it is; the number only orders the list)");
  if (!r.lookFirst.length) out.push("  Nothing stands out in this window. Widen --since, or lower --min-shared for a young repository.");
  for (const e of r.lookFirst) {
    out.push(`  ${e.rank}. [${e.payoff}] ${e.sentence}`);
    out.push(`     Open: ${e.anchors.slice(0, 4).join(", ")}${e.anchors.length > 4 ? ", ..." : ""} · measures: ${e.measures.join(", ")} (${e.findings.join(", ")})`);
  }
  out.push("", `1. Hotspots: code that changes often and is large or intricate (${shown(r.hotspots, r.hotspotsTotal)})`);
  if (!r.hotspots.length) out.push("  none: no code file changed twice in this window");
  for (const h of r.hotspots) out.push(`  [${h.id}] ${h.path}: ${h.commits} commits, ${num(h.linesChanged)} lines changed (${h.relativeChurn}x its size) · ${num(h.lines)} lines, nesting up to ${h.maxDepth} (mean ${h.meanDepth}, deepest at line ${h.anchor.split(":").pop()}) · ${h.authors} author(s) · fix share ${pct(h.fixShare)} (${h.fixCommits} of ${h.commits})${h.fanIn ? ` · imported by ${h.fanIn}` : ""}${h.tested ? "" : " · no test refers to it"}`);
  const cd = r.couplingDropped;
  out.push("", `2. Hidden coupling: files that change together with nothing in the code saying why (${shown(r.coupling, r.couplingTotal)}; at least ${r.options.minShared} shared commits; left out: ${cd.linked} pair(s) the code explains, ${cd.sourceAndTest} pair(s) of a test and the code it changed with)`);
  if (!r.coupling.length) out.push("  none at this support");
  for (const c of r.coupling) out.push(`  [${c.id}] ${c.a} + ${c.b}: together in ${c.shared} of the ${c.either} commits that touched either (${c.aCommits} and ${c.bCommits} of ${c.counted}; ${c.lift}x what their separate rates predict); no import, read, run or mention found · ${c.commits.map(short).join(" ")}`);
  out.push("", "3. Dependency shape (JavaScript and TypeScript imports; Swift files count as imported by the files that use their declarations)");
  out.push(`  Import cycles (${shown(r.cycles, r.cyclesTotal)}${r.moduleImports?.length ? "; JS/TS only: Swift modules cannot import each other in a loop, the build refuses it" : ""})`);
  if (!r.cycles.length) out.push("    none found");
  for (const c of r.cycles) {
    out.push(`    [${c.id}] ${c.size} files, touched by ${c.commits} commits: ${c.files.slice(0, 6).join(", ")}${c.size > 6 ? ", ..." : ""}`);
    for (const e of c.edges) out.push(`         ${e.at} imports ${e.whole ? "" : `${e.names.slice(0, 4).join(", ")}${e.names.length > 4 ? ", ..." : ""} from `}${e.imported}${e.at === c.breakAt ? "   <- cheapest place to break it" : ""}`);
  }
  out.push(`  Unstable foundations: imported by ${r.options.minFanIn} files or more and changing often (${shown(r.foundations, r.foundationsTotal)})`);
  if (!r.foundations.length) out.push("    none found");
  for (const f of r.foundations) out.push(`    [${f.id}] ${f.path}: imported by ${f.fanIn} files, ${f.commits} commits · e.g. ${f.importers.slice(0, 3).join(", ")}${f.tested ? "" : " · no test refers to it"}`);
  out.push(`  Pass-through candidates: modules that mostly hand on one other module's exports (${shown(r.passThrough, r.passThroughTotal)}; a heuristic)`);
  if (!r.passThrough.length) out.push("    none found");
  for (const p of r.passThrough) out.push(`    [${p.id}] ${p.at}: ${p.swift ? `${p.swift}: ${p.forwarded} of ${p.exports} methods are one call on ${p.target}` : `${p.forwarded} of ${p.exports} exports come from ${p.target}`} · ${p.importers} importer(s), ${p.commits} commits`);
  if (r.moduleImports?.length) {
    out.push(`  Swift modules: what each imports from this repository (uses are names read from the text, so "none seen" can be an extension member or operator)`);
    const fromTests = r.moduleImports.filter((x) => x.testsOnly);
    if (fromTests.length) out.push(`    test targets: ${[...new Set(fromTests.map((x) => x.from))].length} import ${[...new Set(fromTests.map((x) => x.to))].join(", ")}${fromTests.some((x) => x.testable) ? ` (@testable: ${[...new Set(fromTests.filter((x) => x.testable).map((x) => x.to))].join(", ")})` : ""}`);
    for (const x of r.moduleImports.filter((y) => !y.testsOnly)) out.push(`    ${x.from} -> ${x.to}${x.testable ? " (@testable)" : ""}: imported in ${x.files} file(s), names seen used in ${x.using}${x.unused.length && x.unused.length < x.files ? `; none seen in ${x.unused.slice(0, 2).join(", ")}${x.unused.length > 2 ? ", ..." : ""}` : x.using ? "" : "; none seen in any"}`);
  }
  out.push("", `4. Duplicated definitions (${shown(r.duplicates, r.duplicatesTotal)} set(s) of files, largest first)`);
  if (!r.duplicates.length) out.push("  none found");
  for (const d of r.duplicates) {
    out.push(`  [${d.id}] ${d.kind === "block" ? `${d.count} identical block(s), ${num(d.tokens)} tokens, in ${d.files.length} files` : `${d.count} exported name(s) defined separately in ${d.files.length} files`}: ${d.files.join(", ")}`);
    for (const x of d.largest) out.push(`       ${x.name}${x.tokens ? ` (${num(x.tokens)} tokens)` : x.sameText ? " (same text)" : " (different text)"}: ${x.at.join(", ")}`);
    if (d.count > d.largest.length) out.push(`       ... ${d.count - d.largest.length} more`);
  }
  out.push("", "5. Knowledge risk (a note)", `  ${r.knowledge.note}`);
  for (const k of r.knowledge.files) out.push(`  [${k.id}] ${k.path}: ${k.author} made ${k.byAuthor} of ${k.commits} commits (${pct(k.share)})`);
  out.push("", `Limits: ${r.coverage}`);
  return out.join("\n");
}

// ------------------------------------------------------------------------------------------- the CLI

/** Run the whole survey on a checkout. Reads Git and tracked files; writes nothing. */
export function survey(root, { paths = [], rev = "HEAD", since = "12 months", ...options } = {}) {
  const history = readHistory(root, { rev, since });
  const g = buildGraph(root);
  const touched = new Set(history.commits.flatMap((c) => c.files.map((f) => f.path)));
  const generated = new Set([...generatedFiles(g), ...generatedPaths(root, history.tree.filter((p) => touched.has(p) && !skipReason(p)), [])]);
  return report(root, history, measure(history, g, { paths, generated, ...options }), g);
}

const USAGE = 'Usage: node survey.mjs [path...] [--since <date|"12 months">] [--rev <rev>] [--top <n>] [--max-commit-files <n>] [--min-shared <n>] [--json] [--root <checkout>]';

function main(argv) {
  const o = { paths: [], since: "12 months", rev: "HEAD", top: 10, maxCommitFiles: 40, minShared: 5, json: false, root: null };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i], v = () => { if (i + 1 >= argv.length) throw new Error(`${a} needs a value`); return argv[++i]; };
    if (a === "--json") o.json = true;
    else if (a === "--since") o.since = v();
    else if (a === "--rev") o.rev = v();
    else if (a === "--top") o.top = Number(v());
    else if (a === "--max-commit-files") o.maxCommitFiles = Number(v());
    else if (a === "--min-shared") o.minShared = Number(v());
    else if (a === "--root") o.root = v();
    else if (a === "-h" || a === "--help") { console.log(USAGE); return 0; }
    else if (a.startsWith("--")) throw new Error(`Unknown option ${a}. ${USAGE}`);
    else o.paths.push(a);
  }
  // With --root, a relative path names a place in that checkout, not one next to where the command was run.
  const base = o.root ? path.resolve(o.root) : process.cwd();
  const root = fs.realpathSync(execFileSync("git", ["rev-parse", "--show-toplevel"], { cwd: base, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim());
  const rel = (t) => {
    let abs = path.resolve(base, t);
    try { abs = fs.realpathSync(abs); } catch { /* not in the checkout: its history may still be */ }
    const r = path.relative(root, abs).split(path.sep).join("/");
    if (r.startsWith("..")) throw new Error(`${t} is outside the repository at ${path.basename(root)}`);
    let isDir = t.endsWith("/") || r === "";
    try { isDir ||= fs.statSync(abs).isDirectory(); } catch { /* gone */ }
    return isDir && r ? r.replace(/\/?$/, "/") : r;
  };
  const r = survey(root, { paths: o.paths.map(rel), rev: o.rev, since: o.since, top: o.top, maxCommitFiles: o.maxCommitFiles, minShared: o.minShared });
  if (!r.window.counted) console.error(`No commit since ${r.window.since} touched ${r.targets.join(", ")}. Check the path, or widen --since.`);
  process.stdout.write((o.json ? JSON.stringify(r, null, 2) : toText(r)) + "\n");
  return 0;
}

if (fs.existsSync(process.argv[1] ?? "") && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { process.exitCode = main(process.argv.slice(2)); } catch (e) { console.error(e.message.split("\n")[0]); process.exitCode = 1; }
}
