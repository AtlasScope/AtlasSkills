#!/usr/bin/env node
// Does the test actually test the change? Runs one command twice, each time in a throwaway copy of the repository:
//   red:   the base revision with ONLY the new or changed test files laid on top. The command should fail here.
//   green: the whole working tree (the change and its tests). The command should pass here.
// A test that passes without the change does not test it, however green it is with it.
//
//   node redgreen.mjs [--tests <path>...] [--base <rev>] [--timeout <s>] [--link <path>]... [--copy <path>]...
//                     [--root <repo>] [--keep] [--with-secrets] [--json] (--run "<command>" | -- <program> [args...])
//
//   --tests     the test files (or folders) that were added or changed. Without it: every file that differs from
//               the base or is untracked, and looks like a test: *.test.*, *.spec.*, *_test.*, test_*.py,
//               *Tests.swift, or anything under test/, tests/, __tests__/, spec/, Tests/ or a folder named *Tests
//   --base      the revision without the change (default HEAD, so the change is what is uncommitted). For a
//               change that is already committed, name the commit before it, such as main
//   --run       the command that runs those tests, as a command line for the shell; after -- the program and
//               its arguments are passed as they are. Narrow it to the tests in question: a whole suite that is
//               already red for another reason proves nothing
//   --timeout   seconds per run (default 120; 1200 for xcodebuild, 600 for swift build or test)
//   --link/--copy  an ignored folder such as node_modules, linked or copied in from the checkout (path, or path=from)
//
// One of four results, and the exit code says which:
//   0  proved: red without the change, green with it
//   1  not proved: the test passes without the change (it does not test it); or the test fails with the change
//      (not fixed); or the red run failed for a reason other than a failed check, such as a new file it could not
//      import, so its red is not evidence yet; or a run ended well while saying that no test ran
//   2  it could not run
// Telling a failed check from a run that never got as far as checking is a heuristic: it looks in the output
// for import, module-not-found, compile and syntax errors as Node, Python, Go, Rust, Java and Swift print them.
// It can miss one, or mistake a test that asserts on such a message. The red output is always shown: read it.
// A test file deleted in the working tree is deleted in the red copy too. Test helpers and fixtures the tests
// need must be named in --tests (or match the patterns), or the red copy will not have them.
//
// The copies live in the system temp folder and are deleted afterwards (--keep leaves them). Nothing is written
// to the checkout itself, except through folders named in --link. This is isolation of files, not a sandbox:
// commands keep network access, credentials in the environment and anything else the user's account allows.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { git, repoName, inside, refuseLinks, makeCopy, placeFolders, environment, runCommand, scrubPaths, clip, stopOnSignal, envNote, defaultTimeout, checkXcodeCopy } from "./case.mjs";
import { folderArg } from "./repeat.mjs";
import { readLog } from "./xcode.mjs";

const USAGE = 'Usage: node redgreen.mjs [--tests <path>...] [--base <rev>] [--timeout <s>] [--link <path>]... [--copy <path>]... [--root <repo>] [--keep] [--with-secrets] [--json] (--run "<command>" | -- <program> [args...])';

/** Does a repository path look like a test file, by the common naming patterns? */
export function isTestPath(p) {
  const parts = p.split("/"), name = parts.at(-1);
  return /\.(test|spec)\.[^.]+/.test(name) || /_test\.[^.]+$/.test(name) || /^test_.*\.py$/.test(name) || parts.slice(0, -1).some((d) => ["test", "tests", "__tests__", "spec"].includes(d))
    // Swift: Tests/ in a package, an Xcode target folder named FooTests or FooUITests, a file named FooTests.swift
    || /[a-z0-9]Tests?\.swift$/.test(name) || parts.slice(0, -1).some((d) => /^(\w*[a-z0-9](UI)?)?Tests$/.test(d));
}

// Output that says no test ran at all. Swift's runners say so and still exit 0 when a filter matches nothing.
const NO_TEST = /no tests? (ran|found|to run)|No tests found|collected 0 items|\[no test files\]|0 tests? (ran|executed)|No matching test cases were run|Executed 0 tests|Test run with 0 tests/i;
const ANSI = /\x1b\[[0-9;?]*[ -/]*[@-~]/g;
/** Did a run that ended well say it ran no tests? XCTest and Swift Testing count apart: an XCTest "Executed 0 tests" beside a Swift Testing "Test run with 8 tests" means 8 ran. */
export const ranNothing = ({ stdout = "", stderr = "" }) => {
  const text = `${stderr}\n${stdout}`.replace(ANSI, "");
  const counts = [...text.matchAll(/Executed (\d+) tests?|Test run with (\d+) tests?/g)].map((m) => +(m[1] ?? m[2]));
  if (counts.some((n) => n > 0)) return false;
  return NO_TEST.test(text);
};

// Output that says the run stopped before any check could fail: [pattern, what it means].
const NOT_A_CHECK = [
  [/Cannot find module|ERR_MODULE_NOT_FOUND|Cannot find package|Module not found|Failed to resolve import|does not provide an export named|ERR_UNKNOWN_FILE_EXTENSION|error TS\d+:|Could not resolve ["']/, "a module or export it imports is missing, or it did not compile"],
  [/ModuleNotFoundError|ImportError|IndentationError|ERROR collecting|errors? during collection|No module named/, "a Python import or collection error"],
  [/\bSyntaxError\b|\bParse error\b/, "a syntax error"],
  [/\[build failed\]|\[setup failed\]|cannot find package|no required module provides package|^\S+\.go:\d+:\d+: undefined: /m, "the Go code did not build"],
  [/error\[E\d{4}\]|could not compile|unresolved import|error: cannot find (macro|function|value|type|struct|trait)/, "the Rust code did not compile"],
  [/error: cannot find symbol|error: package \S+ does not exist|COMPILATION ERROR|Compilation failed|ClassNotFoundException|NoClassDefFoundError/, "the Java code did not compile or load"],
  [/error: no such module|error: cannot find '[^']+' in scope|error: cannot find type|error: value of type .* has no member|^error: Build failed|error: emit-module command failed|\*\* (TEST )?BUILD FAILED \*\*|Testing cancelled because the build failed|error: Unable to find a (destination|device) matching/, "the Swift code did not compile, or xcodebuild could not start the tests"],
  [/missingEntitlement|errSecMissingEntitlement|-34018\b/, "a missing entitlement: an unsigned build carries none, so the keychain or app group refused before any check"],
  [/xcodebuild: error: |Unable to find a (destination|device) matching|Could not resolve package dependencies/, "xcodebuild could not start (project, scheme, destination or packages)"],
  [/command not found|is not recognized as an internal or external command/, "a command it needs is missing"],
];

/** Why a failed run is not evidence of a failed check, or null when nothing in it says so. A heuristic. */
export function notACheck({ exit, error, stdout = "", stderr = "" }) {
  if (error) return { reason: error, line: null };
  // compilers colour their diagnostics even into a pipe; the colour codes sit between "error:" and the message
  const lines = `${stderr}\n${stdout}`.replace(ANSI, "").split("\n").map((l) => l.trim());
  for (const [re, reason] of NOT_A_CHECK) {
    const hits = lines.filter((l) => re.test(l));
    // the line that states the error, before the source line or stack frame that only repeats its name
    if (hits.length) return { reason, line: (hits.find((l) => /error\b.*[:\]]/i.test(l) && !/^(throw|at) /.test(l)) ?? hits[0]).slice(0, 240) };
  }
  // "no test ran" only when no runner counted one: XCTest's "Executed 0 tests" sits beside Swift Testing's own count
  if (ranNothing({ stdout, stderr })) return { reason: "no test ran", line: lines.find((l) => NO_TEST.test(l))?.slice(0, 240) ?? null };
  if (exit === 126 || exit === 127) return { reason: "the command itself could not be started", line: null };
  return null;
}

/** The four results, from how the two runs ended. */
export function classify(red, green) {
  const passed = (r) => r.exit === 0 && !r.error;
  const ended = (r) => r.error ?? (r.signal ? `stopped by ${r.signal}` : `exit ${r.exit}`);
  const stuck = passed(green) ? null : notACheck(green);
  if (stuck) return { outcome: "green-not-evidence", proved: false, why: stuck, text: `Not proved: the run with the change could not run as far as a check (${ended(green)}). It looks like ${stuck.reason}${stuck.line ? `: "${stuck.line}"` : ""}. The copies hold tracked files only, so installed dependencies are missing unless they are brought in: run it again with --link node_modules (or the ignored folder the tests need, such as a virtual environment), and call the test runner from there rather than through a launcher that would download one.` };
  if (!passed(green)) return { outcome: "fails-with-change", proved: false, text: `Not proved: the test fails with the change (${ended(green)}), so the change does not make it pass yet.${passed(red) ? " It passes without the change, so the change may be what breaks it." : ""}` };
  if (ranNothing(green)) return { outcome: "no-test-ran", proved: false, text: "Not proved: with the change the command ended well but its output says no test ran (a filter that matches nothing, or a test the runner did not pick up). Fix the command so it runs the test, then run this again." };
  if (passed(red) && ranNothing(red)) return { outcome: "no-test-ran", proved: false, text: "Not proved: without the change the command ended well but its output says no test ran, so that run says nothing about the test. Check that the test files reached the red copy (--tests) and that the command selects them." };
  if (passed(red)) return { outcome: "passes-without-change", proved: false, text: "Not proved: the test passes without the change, so it does not test it. It would stay green if the change were reverted." };
  const why = notACheck(red);
  if (why) return { outcome: "red-not-evidence", proved: false, why, text: `Not proved yet: without the change the run failed (${ended(red)}), but not because a check failed. It looks like ${why.reason}${why.line ? `: "${why.line}"` : ""}. A test that cannot load fails whatever the change does, so this red is not evidence. Make the test load without the change (name its helpers in --tests, or have it reach the new code in a way that can fail a check), then run this again. This reading of the output is a heuristic.` };
  return { outcome: "proved", proved: true, text: `Proved: the test fails without the change (${ended(red)}) and passes with it. Whether the red run failed on a check, and not on loading, is judged from its output by pattern matching (a heuristic): read the red output below.` };
}

/** Files that differ between the base and the working tree, and untracked ones: [{ path, deleted }]. */
export function changedFiles(root, base) {
  const out = [];
  const parts = git(root, ["diff", "--name-status", "--no-renames", "-z", base]).split("\0");
  for (let i = 0; i + 1 < parts.length; i += 2) out.push({ path: parts[i + 1], deleted: parts[i][0] === "D" });
  for (const f of git(root, ["ls-files", "-z", "--others", "--exclude-standard"]).split("\0").filter(Boolean)) out.push({ path: f, deleted: false });
  return out;
}

export function checkOptions(o) {
  const okRun = typeof o.run === "string" ? o.run.trim() : Array.isArray(o.run) && o.run.length && o.run.every((x) => typeof x === "string");
  if (!okRun) throw new Error('Give the command that runs the tests: --run "<command>", or -- <program> [args...]');
  if (!(Number.isFinite(o.timeout) && o.timeout > 0 && o.timeout <= 3600)) throw new Error("--timeout is 1 to 3600 seconds");
  return o;
}

export async function redgreen(root, options) {
  const o = checkOptions({ base: "HEAD", tests: null, timeout: defaultTimeout(options.run), link: [], copy: [], keep: false, ...options });
  checkXcodeCopy(root, o.run, o);
  let base;
  try { base = git(root, ["rev-parse", "--verify", "--end-of-options", `${o.base}^{commit}`]).trim(); } catch { throw new Error(`--base ${o.base} is not a commit in this repository`); }
  const changed = changedFiles(root, base);
  let tests;
  if (o.tests?.length) {
    // a named folder stands for the files in it; a named file that is gone is deleted in the red copy
    const listed = new Set();
    for (const t of o.tests) {
      const rel = t.replace(/\/+$/, "");
      inside(root, rel);
      let dir = false;
      try { dir = fs.statSync(inside(root, rel)).isDirectory(); } catch { /* gone from the working tree */ }
      if (!dir) listed.add(rel);
      else for (const f of [...git(root, ["ls-files", "-z", "--cached", "--others", "--exclude-standard", "--", rel]).split("\0").filter(Boolean), ...changed.filter((c) => c.path.startsWith(`${rel}/`)).map((c) => c.path)]) listed.add(f);
    }
    tests = [...listed].map((p) => ({ path: p, deleted: !fs.existsSync(inside(root, p)) }));
  } else {
    tests = changed.filter((c) => isTestPath(c.path));
    if (!tests.length) throw new Error(`No added or changed test file found against ${o.base}${changed.length ? ` (${changed.length} other file(s) differ)` : " (nothing differs from it)"}. Name the test files with --tests, or give the commit before the change with --base.`);
  }
  const names = new Set(tests.map((t) => t.path));
  const change = changed.filter((c) => !names.has(c.path)).map((c) => c.path);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "engineer-redgreen-"));
  try {
    const run = async (name, prepare) => {
      const dir = path.join(tmp, name);
      const copy = prepare(dir);
      placeFolders(root, dir, o);
      const res = await runCommand(o.run, { cwd: dir, env: environment(o.secrets ? "inherit" : "guarded"), timeout: o.timeout });
      const dirs = [fs.realpathSync(dir), dir];
      const full = { stdout: scrubPaths(res.stdout, dirs), stderr: scrubPaths(res.stderr, dirs) };
      // a build or test log of thousands of lines: name the first error and the failed tests, at file:line
      const read = SWIFT_RUN.test(runText(o.run)) ? readLog(`${full.stdout}\n${full.stderr}`) : null;
      const found = read ? { status: read.status, errors: read.errors.slice(0, 3), tests: read.tests.slice(0, 6), setup: read.setup.map((x) => x.why), executed: read.executed } : undefined;
      return { full, found, exit: res.exit, signal: res.signal, error: res.error, ms: res.ms, stdout: clip(full.stdout), stderr: clip(full.stderr), revision: copy.revision, ...(o.keep ? { copy: dir } : {}) };
    };
    const red = await run("red", (dir) => {
      const copy = makeCopy(root, base, dir);
      for (const t of tests) {
        refuseLinks(dir, t.path, `test file ${t.path}`);
        const src = inside(root, t.path), dst = inside(dir, t.path);
        fs.rmSync(dst, { force: true, recursive: true });
        if (t.deleted) continue;
        fs.mkdirSync(path.dirname(dst), { recursive: true });
        if (fs.lstatSync(src).isSymbolicLink()) fs.symlinkSync(fs.readlinkSync(src), dst);
        else fs.copyFileSync(src, dst);
      }
      return copy;
    });
    const green = await run("green", (dir) => makeCopy(root, "working-tree", dir));
    // Sort the red run on everything it printed: a load error in the middle of long output is cut from the report's copy.
    const result = classify({ ...red, ...red.full }, { ...green, ...green.full });
    delete red.full; delete green.full;
    return { options: o, base, tests, change, red, green, result };
  } finally {
    if (!o.keep) fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 3 });
  }
}

const short = (s) => (s ? s.slice(0, 7) : "?");
const runText = (r) => (Array.isArray(r) ? r.join(" ") : r);
const SWIFT_RUN = /\bxcodebuild\b|\bswift\s+(test|build)\b/;
const foundText = (f) => !f ? [] : [
  `    read from the log: ${f.status}${f.executed != null ? `, ${f.executed} test(s) ran` : ""}`,
  ...f.errors.map((e) => `    error ${e.file ? `${e.file}:${e.line}` : ""} ${e.message}`.slice(0, 240)),
  ...f.tests.map((t) => `    failed ${t.test} ${t.file ? `${t.file}:${t.line}` : ""}: ${t.message}`.slice(0, 240)),
  ...f.setup.map((w) => `    from how it ran: ${w}`),
];
const ended = (r) => `${r.error ?? (r.signal ? `stopped by ${r.signal}` : `exit ${r.exit}`)} in ${r.ms} ms`;

export function report(root, out) {
  const o = out.options;
  const limits = [
    envNote(o.secrets ? "inherit" : "guarded"),
    `Two runs of one command in temporary clones: red is ${o.base} (${short(out.base)}) plus ${out.tests.length} test file(s) from the working tree, green is the whole working tree (uncommitted and untracked, unignored files included).`,
    "\"Proved\" means this command's result flips with the change. It does not show the test checks the right thing, covers every case, or fails for the reason the change was made: the red output shows what it failed on.",
    "Sorting a failed check from a run that could not load is pattern matching on the output (import, module-not-found, compile and syntax errors for Node, Python, Go, Rust, Java and Swift). It can miss one or flag a test that prints such a message.",
    out.change.length ? "" : "Nothing but the test files differs from the base, so both runs had the same code under test.",
    "One run each: a flaky test can land on either side by chance (repeat.mjs measures that). Test helpers the tests need but that were not named or matched are missing from the red copy.",
    "Commands kept network access and the environment; folders named in --link were shared with the checkout, so both runs used the same dependencies.",
  ].filter(Boolean).join(" ");
  const title = `Red/green: ${runText(o.run)}`.slice(0, 180), key = `redgreen:${runText(o.run).slice(0, 100)}`;
  const files = out.tests.slice(0, 20).map((t) => t.path);
  const obs = (id, name, r, what) => ({ id, locator: `${runText(o.run)} · ${what}`.slice(0, 1000), subjects: [key, ...files], kind: `redgreen:${name}`, summary: `${name === "red" ? "Without the change" : "With the change"}: ${ended(r)}${name === "red" && out.result.why ? `; ${out.result.why.reason}` : ""}`, details: { exit: r.exit, signal: r.signal, error: r.error, revision: r.revision, outputTail: (r.stderr.trim() || r.stdout.trim()).split("\n").filter(Boolean).slice(-5) } });
  return {
    tool: "redgreen",
    title,
    repository: repoName(root),
    revision: out.change.length || out.tests.length ? "working-tree" : out.base,
    command: o.run,
    base: { ref: o.base, sha: out.base },
    tests: out.tests,
    changeFiles: out.change,
    outcome: out.result.outcome,
    proved: out.result.proved,
    verdict: out.result.text,
    ...(out.result.why ? { why: out.result.why } : {}),
    red: out.red,
    green: out.green,
    coverage: limits,
    evidence: {
      scope: "controlled-fixture",
      method: `redgreen.mjs ran the command against ${out.base} with only the test files from the working tree laid on top, and against the whole working tree, each in a temporary clone.`,
      limits,
      subjects: [{ kind: "experiment", key, label: title.slice(0, 200) }, ...files.map((f) => ({ kind: "file", key: f, label: path.posix.basename(f) }))],
      observations: [obs("o1", "red", out.red, `${o.base} (${short(out.base)}) + ${out.tests.length} test file(s)`), obs("o2", "green", out.green, "working tree")],
    },
  };
}

export function toText(r) {
  // the start and the end: the error is usually stated first, the summary last
  const tail = (x, n) => {
    const lines = (x.stderr.trim() || x.stdout.trim()).split("\n").filter((l) => l.trim());
    return (lines.length > n ? [...lines.slice(0, n / 2), "...", ...lines.slice(-n / 2)] : lines).map((l) => `    ${l.slice(0, 220)}`);
  };
  const out = [`${r.title} · ${r.repository}`, "", r.verdict, ""];
  out.push(`Test files (${r.tests.length}): ${r.tests.slice(0, 12).map((t) => `${t.path}${t.deleted ? " (deleted)" : ""}`).join(", ")}${r.tests.length > 12 ? ", ..." : ""}`);
  out.push(r.changeFiles.length ? `The change (${r.changeFiles.length} other file(s) that differ from ${r.base.ref}): ${r.changeFiles.slice(0, 12).join(", ")}${r.changeFiles.length > 12 ? ", ..." : ""}` : `Nothing but the test files differs from ${r.base.ref}: both runs had the same code under test. If the change is already committed, give the commit before it with --base.`);
  out.push("", `[o1] red, without the change (${r.base.ref} ${short(r.base.sha)} + the test files): ${ended(r.red)}${r.red.copy ? ` · kept at ${r.red.copy}` : ""}`, ...foundText(r.red.found), ...tail(r.red, r.red.found ? 4 : r.outcome === "proved" || r.outcome === "red-not-evidence" ? 14 : 4));
  out.push(`[o2] green, with the change (working tree): ${ended(r.green)}${r.green.copy ? ` · kept at ${r.green.copy}` : ""}`, ...foundText(r.green.found), ...tail(r.green, r.green.found ? 4 : r.outcome === "fails-with-change" ? 14 : 4));
  out.push("", `Limits: ${r.coverage}`);
  return out.join("\n");
}

export function parseArgs(argv) {
  const o = { link: [], copy: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i], v = () => { if (i + 1 >= argv.length) throw new Error(`${a} needs a value`); return argv[++i]; };
    if (a === "--") { o.run = argv.slice(i + 1); break; }
    else if (a === "--json") o.json = true;
    else if (a === "--keep") o.keep = true;
    else if (a === "--with-secrets") o.secrets = true;
    else if (a === "--tests") { o.tests ??= []; while (i + 1 < argv.length && !argv[i + 1].startsWith("--")) o.tests.push(argv[++i]); if (!o.tests.length) throw new Error("--tests needs at least one path"); }
    else if (a === "--base") o.base = v();
    else if (a === "--timeout") o.timeout = Number(v());
    else if (a === "--run") o.run = v();
    else if (a === "--root") o.root = v();
    else if (a === "--link" || a === "--copy") o[a.slice(2)].push(folderArg(v()));
    else if (a === "-h" || a === "--help") o.help = true;
    else throw new Error(a.startsWith("--") ? `Unknown option ${a}` : `Unexpected ${a}. Give the command with --run "<command>", or after --`);
  }
  return o;
}

async function main(argv) {
  const { json, help, root: from, ...o } = parseArgs(argv);
  if (help) { console.log(USAGE); return 0; }
  checkOptions({ timeout: defaultTimeout(o.run), ...o });
  const cwd = process.cwd();
  const root = fs.realpathSync(git(from ? path.resolve(from) : cwd, ["rev-parse", "--show-toplevel"]).trim());
  // test paths are given from where the command is typed; the repository wants them from its top
  if (o.tests) o.tests = o.tests.map((t) => {
    const rel = path.relative(root, path.resolve(fs.realpathSync(cwd), t)).split(path.sep).join("/");
    if (!rel || rel.startsWith("..")) throw new Error(`${t} is not a path inside the repository`);
    return rel;
  });
  stopOnSignal();
  const r = report(root, await redgreen(root, o));
  process.stdout.write((json ? JSON.stringify(r, null, 2) : toText(r)) + "\n");
  return r.proved ? 0 : 1;
}

if (fs.existsSync(process.argv[1] ?? "") && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).then((code) => { process.exitCode = code; }, (e) => { console.error(String(e.stderr || e.message).trim().split("\n").slice(-3).join("\n")); process.exitCode = 2; });
}
