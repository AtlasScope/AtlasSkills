// Shared reading of a Git checkout for the refactor instruments: which files are tracked, what kind each is,
// how big it is, and how the code divides into units. Nothing here writes to the repository.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export class UsageError extends Error {}

const GIT_ENV = { ...process.env, LC_ALL: "C", GIT_TERMINAL_PROMPT: "0", GIT_OPTIONAL_LOCKS: "0" };

/** Run git in `root`. Returns stdout as text (or a Buffer with `raw`), or null on failure when `allowFail` is set. */
export function git(root, args, { input, allowFail = false, raw = false } = {}) {
  const r = spawnSync("git", args, { cwd: root, input, encoding: raw ? undefined : "utf8", maxBuffer: 2 ** 31 - 1, env: GIT_ENV });
  if (r.error) throw new UsageError(`Could not run git: ${r.error.message}`);
  if (r.status !== 0) {
    if (allowFail) return null;
    throw new UsageError(`git ${args.slice(0, 3).join(" ")} failed: ${String(r.stderr || "").trim().split("\n")[0] || `exit ${r.status}`}`);
  }
  return r.stdout;
}

export function repoRoot(start) {
  const out = git(start, ["rev-parse", "--show-toplevel"], { allowFail: true });
  if (!out) throw new UsageError(`${start} is not inside a Git checkout.`);
  // Git may spell the root through a symlink (/tmp on macOS); every path is compared in its real spelling.
  try { return fs.realpathSync(out.trim()); } catch { return out.trim(); }
}

/** Paths given on the command line, relative to the checkout root, with symlinks resolved. A path outside the checkout is a usage error. */
export function scopesFrom(root, base, args) {
  return args.map((p) => {
    const full = path.resolve(base, p);
    const spell = (abs) => path.relative(root, abs).split(path.sep).join("/") || ".";
    let rel = spell(full);
    if (rel.startsWith("..")) { try { rel = spell(fs.realpathSync(full)); } catch { /* not on disk: keep the spelling given */ } }
    if (rel.startsWith("..") || path.isAbsolute(rel)) throw new UsageError(`${p} is outside the checkout at ${root}.`);
    return rel;
  });
}

export const revParse = (root, rev) => {
  const out = git(root, ["rev-parse", "--verify", "--quiet", `${rev}^{commit}`], { allowFail: true });
  if (!out) throw new UsageError(`There is no commit named ${rev}.`);
  return out.trim();
};

/** True when this file is the program Node was asked to run, including through a symlinked folder. */
export function invokedDirectly(metaUrl) {
  if (!process.argv[1]) return false;
  try { return fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(metaUrl)); } catch { return false; }
}

// Flags: --name value, --name=value, bare --flag for booleans, a repeatable flag collects a list. The rest is positional.
export function parseArgs(argv, spec) {
  const out = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--") { out._.push(...argv.slice(i + 1)); break; }
    if (!arg.startsWith("--")) { out._.push(arg); continue; }
    const eq = arg.indexOf("=");
    const name = eq === -1 ? arg.slice(2) : arg.slice(2, eq);
    const kind = spec[name];
    if (!kind) throw new UsageError(`Unknown option --${name}.`);
    if (kind === "boolean") { out[name] = true; continue; }
    const value = eq === -1 ? argv[++i] : arg.slice(eq + 1);
    if (value === undefined) throw new UsageError(`Option --${name} needs a value.`);
    if (kind === "number") {
      const n = Number(value);
      if (!Number.isFinite(n) || n <= 0) throw new UsageError(`Option --${name} needs a number above zero, got "${value}".`);
      out[name] = n;
    } else if (kind === "list") (out[name] ??= []).push(value);
    else out[name] = value;
  }
  return out;
}

const LANGUAGES = {
  TypeScript: "ts tsx mts cts", JavaScript: "js jsx mjs cjs", Python: "py pyi", Go: "go", Rust: "rs", Java: "java",
  Kotlin: "kt kts", Scala: "scala sc", "C#": "cs", "F#": "fs fsx", Swift: "swift", "Objective-C": "m mm", C: "c h",
  "C++": "cc cpp cxx hpp hh hxx ipp", Ruby: "rb rake", PHP: "php", Elixir: "ex exs", Erlang: "erl hrl", Haskell: "hs",
  OCaml: "ml mli", Clojure: "clj cljs cljc", Dart: "dart", Lua: "lua", R: "r", Julia: "jl", Shell: "sh bash zsh",
  PowerShell: "ps1 psm1", SQL: "sql", Vue: "vue", Svelte: "svelte", Zig: "zig", Perl: "pl pm", Groovy: "groovy gradle",
  Terraform: "tf",
};
const BY_EXT = new Map(Object.entries(LANGUAGES).flatMap(([lang, exts]) => exts.split(" ").map((e) => [e, lang])));

export const isVendored = (file) => VENDORED.test(file);
/** The folder that made a file count as vendored or built ("tools/build/"), or null when it was its name. */
export const vendoredFolder = (file) => { const m = VENDORED_DIR.exec(file); return m ? file.slice(0, m.index + m[0].length) : null; };
export const isTestPath = (file) => TEST.test(file);
export const languageOf = (file) => BY_EXT.get(path.extname(file).slice(1).toLowerCase()) || null;

const VENDORED_DIR = /(^|\/)(node_modules|vendor|vendored|third[_-]party|bower_components|Pods|Carthage|\.venv|venv|dist|build|out|target|\.next|coverage|\.yarn)\//;
const VENDORED = /(^|\/)(node_modules|vendor|vendored|third[_-]party|bower_components|Pods|Carthage|\.venv|venv|dist|build|out|target|\.next|coverage|\.yarn)\/|\.min\.(js|css)$|(^|\/)(package-lock\.json|yarn\.lock|pnpm-lock\.yaml|Cargo\.lock|go\.sum|poetry\.lock|Gemfile\.lock|composer\.lock)$/;
const GENERATED_NAME = /(\.pb\.(go|cc|h)|_pb2(_grpc)?\.pyi?|\.g\.dart|\.generated\.[a-z]+|\.designer\.cs|\.gen\.[a-z]+)$/i;
const GENERATED_HEAD = /@generated|code generated .{0,80}do not edit|do not edit(?: by hand| manually| directly)?[.!]? ?(?:this file|generated)|auto-?generated (?:file|code|by)|this file (?:was|is) (?:auto-?)?generated/i;
const TEST = /(^|\/)(tests?|__tests__|specs?|e2e|testing|testdata|fixtures|__mocks__|__snapshots__|[^/]*Tests)\/|[._-](test|spec)s?\.[a-z0-9]+$|_test\.(go|py|rb|exs|c|cc|cpp)$|(^|\/)test_[^/]+\.py$|(Test|Tests|Spec|IT)\.(java|kt|cs|swift|scala|groovy)$/;

/** What a tracked file is: code, test, generated, vendored (or built) or other. `head` is the start of its text. */
export function kindOf(file, head = "") {
  if (VENDORED.test(file)) return "vendored";
  if (!languageOf(file)) return "other";
  if (GENERATED_NAME.test(file) || GENERATED_HEAD.test(head.slice(0, 600))) return "generated";
  return TEST.test(file) ? "test" : "code";
}

const countLines = (buf) => {
  if (!buf.length) return 0;
  let n = 0;
  for (let i = 0; i < buf.length; i++) if (buf[i] === 10) n++;
  return buf[buf.length - 1] === 10 ? n : n + 1;
};

// Blob contents at a revision, 400 paths at a time through one `git cat-file --batch` each.
function blobsAt(root, rev, files) {
  const out = new Map();
  for (let i = 0; i < files.length; i += 400) {
    const chunk = files.slice(i, i + 400);
    const buf = git(root, ["cat-file", "--batch"], { input: chunk.map((f) => `${rev}:${f}\n`).join(""), raw: true });
    let at = 0;
    for (const f of chunk) {
      const nl = buf.indexOf(10, at);
      const head = buf.subarray(at, nl).toString("utf8");
      const m = /^[0-9a-f]+ (\w+) (\d+)$/.exec(head);
      if (!m) { at = nl + 1; out.set(f, Buffer.alloc(0)); continue; }
      const size = Number(m[2]);
      out.set(f, m[1] === "blob" ? buf.subarray(nl + 1, nl + 1 + size) : Buffer.alloc(0));
      at = nl + 1 + size + 1;
    }
  }
  return out;
}

const inside = (file, scopes) => !scopes.length || scopes.some((s) => s === "." || file === s || file.startsWith(s.endsWith("/") ? s : s + "/"));

/**
 * Every tracked file with its kind, language and line count. With `rev`, reads that commit; otherwise the working
 * tree's tracked files as they are on disk. `scopes` limits it to folders or files, relative to the root.
 */
export function inventory(root, { rev = null, scopes = [], untracked = false } = {}) {
  // `untracked` adds files Git does not track yet and does not ignore: code a refactor has written but not staged.
  const listing = rev ? git(root, ["ls-tree", "-r", "-z", "--name-only", rev]) : git(root, ["ls-files", "-z", ...(untracked ? ["-co", "--exclude-standard"] : [])]);
  const files = listing.split("\0").filter(Boolean).filter((f) => inside(f, scopes));
  const wanted = files.filter((f) => languageOf(f) && !VENDORED.test(f));
  const blobs = rev ? blobsAt(root, rev, wanted) : null;
  const read = (f) => {
    if (blobs) return blobs.get(f) || Buffer.alloc(0);
    try { return fs.readFileSync(path.join(root, f)); } catch { return Buffer.alloc(0); }
  };
  return files.map((f) => {
    const lang = languageOf(f);
    if (!lang || VENDORED.test(f)) return { path: f, kind: kindOf(f), lang, lines: 0 };
    const buf = read(f);
    return { path: f, kind: kindOf(f, buf.subarray(0, 600).toString("utf8")), lang, lines: countLines(buf) };
  });
}

const dominant = (files) => {
  const by = new Map();
  for (const f of files) by.set(f.lang, (by.get(f.lang) || 0) + f.lines);
  return [...by.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || null;
};

const unit = (id, dirs, files, budget) => {
  const code = files.filter((f) => f.kind === "code"), tests = files.filter((f) => f.kind === "test");
  const lines = files.reduce((n, f) => n + f.lines, 0);
  return {
    id, dirs, files: files.map((f) => f.path).sort(), lines,
    codeLines: code.reduce((n, f) => n + f.lines, 0), testLines: tests.reduce((n, f) => n + f.lines, 0),
    codeFiles: code.length, testFiles: tests.length, lang: dominant(code.length ? code : files), oversized: lines > budget,
  };
};

/**
 * Divide code and test files into units no larger than `budget` lines where the folders allow it. A folder that fits
 * is one unit. A folder that does not is split into its subfolders; small sibling folders are bundled together up to
 * the budget, and files sitting directly in a split folder form their own unit. A flat folder that is too large is
 * cut into numbered parts of consecutive files (`dir#1`, `dir#2`). Only a single file larger than the budget stays oversized.
 */
export function unitsOf(files, budget = 3000) {
  const node = () => ({ dirs: new Map(), files: [], lines: 0 });
  const tree = node();
  for (const f of files) {
    if (f.kind !== "code" && f.kind !== "test") continue;
    let n = tree;
    n.lines += f.lines;
    for (const d of f.path.split("/").slice(0, -1)) {
      if (!n.dirs.has(d)) n.dirs.set(d, node());
      n = n.dirs.get(d);
      n.lines += f.lines;
    }
    n.files.push(f);
  }
  const all = (n) => [...n.files, ...[...n.dirs.values()].flatMap(all)];
  // Consecutive files, by name, in parts that fit the budget. Only a single file larger than the budget overflows.
  const partition = (files) => {
    const parts = [[]];
    let size = 0;
    for (const f of [...files].sort((x, y) => (x.path < y.path ? -1 : 1))) {
      if (size + f.lines > budget && parts.at(-1).length) { parts.push([]); size = 0; }
      parts.at(-1).push(f); size += f.lines;
    }
    return parts;
  };
  const count = (n) => n.files.length + [...n.dirs.values()].reduce((t, c) => t + count(c), 0);
  const out = [];
  const walk = (n, at) => {
    if (!count(n)) return;
    // Name a unit by the deepest folder that actually holds its content, not by empty folders above it.
    while (!n.files.length && n.dirs.size === 1) { const [name, child] = [...n.dirs.entries()][0]; at = at ? `${at}/${name}` : name; n = child; }
    if (n.lines <= budget || (n.dirs.size === 0 && n.files.length < 2)) { out.push(unit(at || ".", [at || "."], all(n), budget)); return; }
    if (n.dirs.size === 0) {
      // A flat folder that is too large is cut into numbered parts.
      partition(n.files).forEach((files, i) => out.push(unit(`${at || "."}#${i + 1}`, [at || "."], files, budget)));
      return;
    }
    if (n.files.length) {
      // The files sitting directly in a split folder: one unit, or numbered parts when they do not fit in one.
      const loose = at ? `${at}/*` : "*";
      const parts = partition(n.files);
      parts.forEach((files, i) => out.push(unit(parts.length === 1 ? loose : `${loose}#${i + 1}`, [], files, budget)));
    }
    let bundle = [], size = 0;
    const flush = () => {
      if (!bundle.length) return;
      const dirs = bundle.map(([name]) => (at ? `${at}/${name}` : name));
      const id = bundle.length === 1 ? dirs[0] : `${at ? at + "/" : ""}{${bundle.map(([name]) => name).join(",")}}`;
      out.push(unit(id, dirs, bundle.flatMap(([, c]) => all(c)), budget));
      bundle = []; size = 0;
    };
    for (const [name, child] of [...n.dirs.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
      if (!count(child)) continue;
      if (child.lines > budget / 4) { flush(); walk(child, at ? `${at}/${name}` : name); continue; }
      if (size + child.lines > budget) flush();
      bundle.push([name, child]); size += child.lines;
    }
    flush();
  };
  walk(tree, "");
  return out;
}

/** The unit a file belongs to: the one that listed it, else the one whose folder holds it most closely, else null. */
export function unitFor(file, units) {
  const listed = units.find((u) => u.files.includes(file));
  if (listed) return listed;
  const dir = path.posix.dirname(file);
  let best = null;
  const offer = (u, d, exact) => { const rank = d.length * 2 + (exact ? 1 : 0); if (!best || rank > best.rank) best = { u, rank }; };
  for (const u of units) {
    for (const d of u.dirs || []) if (d === "." || file === d || file.startsWith(d + "/")) offer(u, d === "." ? "" : d, false);
    // A unit of the files sitting directly in a split folder ("src/*", or "*" at the root) takes new files in that folder.
    const loose = u.id.replace(/#\d+$/, "");
    if (loose === "*" && dir === ".") offer(u, "", true);
    else if (loose.endsWith("/*") && dir === loose.slice(0, -2)) offer(u, dir, true);
  }
  return best ? best.u : null;
}

/** Commits since a date, newest first, each with the files it touched. Merges are left out. */
export function history(root, { since = "12 months ago", scopes = [], rev = "HEAD" } = {}) {
  const args = ["log", rev, "--no-merges", `--since=${since}`, "--name-only", "--format=%x01%H%x02%cs%x02%an%x02%s"];
  if (scopes.length && !scopes.includes(".")) args.push("--", ...scopes);
  const out = git(root, args, { allowFail: true }) || "";
  return out.split("\x01").filter(Boolean).map((block) => {
    const [head, ...rest] = block.split("\n");
    const [sha, date, author, subject] = head.split("\x02");
    return { sha, date, author, subject, files: rest.map((l) => l.trim()).filter(Boolean) };
  });
}

export const fmt = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
