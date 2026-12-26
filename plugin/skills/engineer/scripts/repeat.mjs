#!/usr/bin/env node
// Is it flaky, and how slow is it really? Runs one command many times in a throwaway copy of the repository and
// reports how many runs passed and failed, the distinct ways it failed, and how long it took.
//
//   node repeat.mjs [--runs <n>] [--ref <rev|working-tree>] [--fresh] [--parallel <k>] [--until-fail]
//                   [--timeout <s>] [--env KEY=VALUE]... [--link <path>]... [--copy <path>]... [--root <repo>] [--keep] [--with-secrets] [--json]
//                   (--run "<command>" | -- <program> [args...])
//
//   --runs        how many times to run it (default 20)
//   --ref         a revision, or "working-tree" (the default: HEAD plus uncommitted and untracked, unignored files)
//   --fresh       a new copy for every run, so no run sees what another left behind. Without it the runs share one
//                 copy and happen one after another, as they would in a checkout
//   --parallel    k copies running at once, to bring out contention for ports, files or shared services
//   --until-fail  stop at the first failure and keep that copy and its full output (the paths are printed)
//   --timeout     seconds per run (default 120; 1200 for xcodebuild, 600 for swift build or test); a run that times out counts as a failure
//   --env         set a variable for every run, such as a seed or a clock setting. Each run also gets
//                 ENGINEER_REPEAT_RUN, its number starting at 1
//   --link/--copy an ignored folder such as node_modules, linked or copied in from the checkout (path, or path=from)
//   --run         a command line for the shell; after -- the program and its arguments are passed as they are
//
// A run fails when it exits with anything but 0, is stopped by a signal or times out. Failures are grouped by a
// signature: how the run ended plus the lines of its output that look like errors (the last three lines when none
// do), with timestamps, durations, addresses, temp paths, and line and column numbers taken out, so the same
// failure groups together from run to run. The grouping is text matching: two different faults that print the
// same line share a group, and one fault that prints varying text can split into several.
// Timing is wall-clock time on this machine. The first run is reported apart as the cold run; the figures are
// for the runs after it.
// Exit code: 0 when every run passed, 1 when any failed, 2 when it could not run.
//
// The copies live in the system temp folder and are deleted afterwards (--keep leaves them). Nothing is written
// to the checkout itself, except through folders named in --link. This is isolation of files, not a sandbox:
// commands keep network access, credentials in the environment and anything else the user's account allows.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { git, repoName, makeCopy, placeFolders, environment, runCommand, scrubPaths, clip, stopOnSignal, envNote, defaultTimeout, checkXcodeCopy } from "./case.mjs";

const USAGE = 'Usage: node repeat.mjs [--runs <n>] [--ref <rev|working-tree>] [--fresh] [--parallel <k>] [--until-fail] [--timeout <s>] [--env KEY=VALUE]... [--link <path>]... [--copy <path>]... [--root <repo>] [--keep] [--with-secrets] [--json] (--run "<command>" | -- <program> [args...])';
const ERROR_LINE = /\b\w*(Error|Exception)\b|\berror\b|\bnot ok\b|✖|✗|\bfail(ed|ure|ures|s|ing)?\b|\bpanic|\bassert|\bfatal\b|\btraceback\b/i;
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const TEMP = [...new Set([os.tmpdir(), (() => { try { return fs.realpathSync(os.tmpdir()); } catch { return os.tmpdir(); } })()])].map(escape);
const TEMP_PATH = new RegExp(`(?:${[...TEMP, "(?:/private)?/tmp", "(?:/private)?/var/folders", "[A-Za-z]:\\\\[^\\s\"']*\\\\Temp"].join("|")})(?:[\\\\/][^\\s"'\`)\\]:,;]*)?`, "g");

/** Output with what changes from run to run taken out: clock times, durations, addresses, ids, temp paths, line and column numbers. */
export function normalize(text) {
  return String(text ?? "")
    .replace(/\x1b\[[0-9;?]*[ -/]*[@-~]/g, "")
    .replace(/\r/g, "")
    .replace(/\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2})?([.,]\d+)?(Z|[+-]\d{2}:?\d{2})?/g, "<time>")
    .replace(/\b\d{4}-\d{2}-\d{2}\b/g, "<date>")
    .replace(/\b1\d{9}(\d{3})?\b/g, "<time>") // seconds or milliseconds since 1970
    .replace(/\b\d{1,2}:\d{2}:\d{2}([.,]\d+)?\b/g, "<time>")
    .replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, "<id>")
    .replace(/\b0x[0-9a-f]+\b/gi, "<hex>")
    .replace(/\b(?=[0-9a-f]*\d)(?=[0-9a-f]*[a-f])[0-9a-f]{8,}\b/gi, "<hex>")
    .replace(TEMP_PATH, "<tmp>")
    .replace(/\b\d+(\.\d+)?\s?(ns|µs|μs|us|ms|s|secs?|seconds?|m|mins?|minutes?|h|hours?)\b/g, "<dur>")
    .replace(/\b(\w*(?:duration|elapsed|time|took)\w*)(\s*[:=]?\s*)\d+(\.\d+)?/gi, "$1$2<dur>")
    .replace(/\((\d+),(\d+)\)/g, "(<n>)")
    .replace(/:\d+(:\d+)?\b/g, ":<n>")
    .replace(/\b(line|col|column|char|offset|pid|port|process|thread|worker)([ =#]+)\d+/gi, "$1$2<n>")
    .split("\n").map((l) => l.replace(/\s+/g, " ").trim()).filter(Boolean).join("\n");
}

/** How a run ended, and the lines that say why: the same failure gets the same signature from run to run. */
export function signature({ exit, signal, error, stdout, stderr }) {
  const status = error ? error : signal ? `stopped by ${signal}` : `exit ${exit}`;
  // output cut short by a timeout stops wherever it happened to be, so it is not part of the signature
  const lines = error ? [] : normalize(`${stderr ?? ""}\n${stdout ?? ""}`).split("\n").filter(Boolean);
  const errors = lines.filter((l) => ERROR_LINE.test(l)).slice(0, 5);
  const fingerprint = (errors.length ? errors : lines.slice(-3)).join("\n");
  return { id: crypto.createHash("sha256").update(`${status}\n${fingerprint}`).digest("hex").slice(0, 8), status, fingerprint };
}

/** The failed runs grouped by signature, most frequent first, each with one sample. */
export function groupFailures(results) {
  const groups = new Map();
  for (const r of results.filter((x) => x.failed)) {
    const s = r.signature ?? signature(r);
    if (!groups.has(s.id)) groups.set(s.id, { ...s, count: 0, runs: [], sample: { run: r.run, stdout: r.stdout, stderr: r.stderr } });
    const g = groups.get(s.id);
    g.count++;
    g.runs.push(r.run);
  }
  return [...groups.values()].sort((a, b) => b.count - a.count || a.runs[0] - b.runs[0]);
}

/** The 95% Wilson interval for k failures in n runs, as rates from 0 to 1. */
export function wilson(k, n, z = 1.96) {
  if (!n) return { low: 0, high: 1 };
  const p = k / n, d = 1 + (z * z) / n;
  const mid = (p + (z * z) / (2 * n)) / d, half = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / d;
  return { low: Math.max(0, mid - half), high: Math.min(1, mid + half) };
}

/** With none seen in n runs, a real rate up to about 3/n is still consistent with that (95%): the rule of three. */
export const ruleOfThree = (n) => (n ? Math.min(1, 3 / n) : 1);

/** Milliseconds per run, in run order: the first apart as the cold run, the rest summarised. */
export function timing(ms) {
  if (!ms.length) return null;
  const rest = (ms.length > 1 ? ms.slice(1) : ms).slice().sort((a, b) => a - b), n = rest.length;
  const rank = (p) => rest[Math.min(n - 1, Math.max(0, Math.ceil(p * n) - 1))];
  return { cold: ms[0], runs: n, min: rest[0], median: n % 2 ? rest[(n - 1) / 2] : Math.round((rest[n / 2 - 1] + rest[n / 2]) / 2), p90: rank(0.9), max: rest[n - 1] };
}

const pct = (x) => (x > 0 && x < 0.01 ? "under 1%" : x > 0.99 && x < 1 ? "over 99%" : `${Math.round(x * 100)}%`);

/** The plain verdict. It never says "not flaky": passing every time only bounds how often it can fail. */
export function verdict(results, asked = results.length) {
  const n = results.length, k = results.filter((r) => r.failed).length;
  const early = n < asked ? ` Stopped after run ${n} of ${asked}.` : "";
  if (!n) return { kind: "no-runs", failed: 0, runs: 0, text: "No run finished." };
  if (!k) return { kind: "always-passed", failed: 0, runs: n, rate: 0, bound: ruleOfThree(n), text: `Always passed: ${n} of ${n} runs. That does not show it never fails: with 0 failures in ${n} runs, a real failure rate up to about ${pct(ruleOfThree(n))} (3/${n}, the "rule of three") is still consistent with this result.${early}` };
  if (k === n) return { kind: "always-failed", failed: k, runs: n, rate: 1, bound: ruleOfThree(n), text: `Always failed: ${n} of ${n} runs${n === 1 ? ". One run cannot tell a steady failure from a flaky one" : `. With 0 passes in ${n} runs it could still pass up to about ${pct(ruleOfThree(n))} of the time (3/${n})`}.${early}` };
  const ci = wilson(k, n);
  return { kind: "flaky", failed: k, runs: n, rate: k / n, interval: ci, text: `Flaky: failed ${k} of ${n} runs (${pct(k / n)}). The real failure rate is probably between ${pct(ci.low)} and ${pct(ci.high)} (95% Wilson interval).${early}` };
}

/** What the order of passes and failures suggests when the runs shared one copy, or null. */
export function pattern(results, { fresh, parallel }) {
  const n = results.length, bad = results.filter((r) => r.failed).map((r) => r.run);
  if (fresh || parallel > 1 || n < 3 || !bad.length || bad.length === n) return null;
  if (bad.length === 1 && bad[0] === 1) return "Only the first run failed. It may need something an earlier run leaves behind (a cache, a build output). --fresh would show it: every run would then fail.";
  if (bad.length === n - 1 && !bad.includes(1)) return "Only the first run passed. Something a run leaves behind may break the next one. --fresh would show it: every run would then pass.";
  return null;
}

const statusOf = (dir) => new Set(git(dir, ["status", "--porcelain", "-z", "--ignored"]).split("\0").filter(Boolean));

export function checkOptions(o) {
  const whole = (v, name, max) => { if (!Number.isInteger(v) || v < 1 || v > max) throw new Error(`${name} must be a whole number from 1 to ${max}`); };
  const okRun = typeof o.run === "string" ? o.run.trim() : Array.isArray(o.run) && o.run.length && o.run.every((x) => typeof x === "string");
  if (!okRun) throw new Error('Give the command to run: --run "<command>", or -- <program> [args...]');
  whole(o.runs, "--runs", 10000);
  whole(o.parallel, "--parallel", 64);
  if (!(Number.isFinite(o.timeout) && o.timeout > 0 && o.timeout <= 3600)) throw new Error("--timeout is 1 to 3600 seconds");
  for (const k of Object.keys(o.env)) if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(k)) throw new Error(`--env needs KEY=VALUE, not ${k}`);
  return o;
}

/** Run the command opts.runs times in throwaway copies of root and return every run, in order. */
export async function repeat(root, options) {
  const o = checkOptions({ runs: 20, ref: "working-tree", fresh: false, parallel: 1, untilFail: false, timeout: defaultTimeout(options.run), env: {}, link: [], copy: [], keep: false, ...options });
  checkXcodeCopy(root, o.run, o);
  const base = fs.mkdtempSync(path.join(os.tmpdir(), "engineer-repeat-"));
  const results = [], keepers = new Set();
  let next = 0, stop = false, copyInfo = null, leftovers = null, kept = null;
  const newCopy = (name) => {
    const dir = path.join(base, name);
    const info = makeCopy(root, o.ref, dir);
    placeFolders(root, dir, o);
    copyInfo ??= info;
    return dir;
  };
  const worker = async (w) => {
    let dir = o.fresh ? null : newCopy(`copy-${w + 1}`);
    while (!stop && next < o.runs) {
      const run = ++next;
      if (o.fresh) dir = newCopy(`run-${run}`);
      const before = run === 1 && !o.fresh ? statusOf(dir) : null;
      const res = await runCommand(o.run, { cwd: dir, env: { ...environment(o.secrets ? "inherit" : "guarded"), ...o.env, ENGINEER_REPEAT_RUN: String(run) }, timeout: o.timeout });
      const dirs = [fs.realpathSync(dir), dir];
      const failed = res.exit !== 0 || Boolean(res.error);
      const out = { stdout: scrubPaths(res.stdout, dirs), stderr: scrubPaths(res.stderr, dirs) };
      results.push({ run, copy: path.basename(dir), failed, exit: res.exit, signal: res.signal, error: res.error, ms: res.ms, stdout: clip(out.stdout), stderr: clip(out.stderr), signature: failed ? signature({ ...res, ...out }) : null });
      // what the first run left in a shared copy: later runs did not start from a clean one
      if (before) leftovers = [...statusOf(dir)].filter((x) => !before.has(x)).map((x) => x.slice(3));
      if (failed && o.untilFail && !stop) {
        stop = true;
        keepers.add(path.basename(dir));
        kept = { run, copy: dir, stdout: path.join(base, `run-${run}.stdout.txt`), stderr: path.join(base, `run-${run}.stderr.txt`) };
        fs.writeFileSync(kept.stdout, res.stdout);
        fs.writeFileSync(kept.stderr, res.stderr);
        for (const f of [kept.stdout, kept.stderr]) keepers.add(path.basename(f));
      }
      if (o.fresh && !o.keep && !keepers.has(path.basename(dir))) fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3 });
    }
  };
  try {
    await Promise.all(Array.from({ length: Math.min(o.parallel, o.runs) }, (_, w) => worker(w)));
  } finally {
    if (!o.keep) {
      if (!keepers.size) fs.rmSync(base, { recursive: true, force: true, maxRetries: 3 });
      else for (const f of fs.readdirSync(base)) if (!keepers.has(f)) fs.rmSync(path.join(base, f), { recursive: true, force: true, maxRetries: 3 });
    }
  }
  results.sort((a, b) => a.run - b.run);
  return { options: o, copy: copyInfo, results, leftovers, kept, ...(o.keep ? { folder: base } : {}) };
}

const short = (s) => (s ? s.slice(0, 7) : "?");
const runText = (r) => (Array.isArray(r) ? r.join(" ") : r);
const describe = (c, ref) => (c.working ? `working tree (HEAD ${short(c.revision)}${c.changed ? ` + ${c.changed} uncommitted file(s)` : ", nothing uncommitted"})` : `${ref} (${short(c.revision)})`);
const seconds = (ms) => (ms < 1000 ? `${ms} ms` : `${(ms / 1000).toFixed(ms < 10000 ? 2 : 1)} s`);

export function report(root, out) {
  const o = out.options, n = out.results.length;
  const v = verdict(out.results, o.runs), failures = groupFailures(out.results), t = timing(out.results.map((r) => r.ms));
  const how = o.fresh ? "a new copy for every run" : o.parallel > 1 ? `${Math.min(o.parallel, o.runs)} copies, each reused by the runs it took in turn` : "one copy, the runs one after another";
  const limits = [
    envNote(o.secrets ? "inherit" : "guarded"),
    `${n} run(s) of one command in ${how}${o.parallel > 1 ? `, ${Math.min(o.parallel, o.runs)} at a time` : ""}, in temporary clones of the repository (a "working-tree" copy includes uncommitted and untracked, unignored files).`,
    "A sample of runs bounds a failure rate; it does not prove one. Runs on this machine, with this load, network and clock, say little about another machine.",
    "Failures are grouped by matching text after timestamps, durations, addresses, temp paths and line numbers are taken out: different faults that print the same error line share a group.",
    `Timing is wall-clock time${o.parallel > 1 ? ", measured while the copies competed for the machine" : ""}${o.fresh ? "; every run started in a new copy, so each is a cold start as far as files go" : ""}; the first run is reported apart and is not in the other figures.`,
    o.fresh ? "" : "Runs in the same copy see the files earlier runs left; --fresh removes that. Either way they share whatever lives outside the copy: ports, databases, caches in the home folder, services.",
    "Commands kept network access and the environment; folders named in --link were shared with the checkout. Anything a run left running was stopped when it ended.",
  ].filter(Boolean).join(" ");
  const title = `Repeat: ${runText(o.run)}`.slice(0, 180);
  const key = `repeat:${runText(o.run).slice(0, 100)}`;
  const where = `${n} run(s) of ${runText(o.run)} · ${describe(out.copy, o.ref)}`.slice(0, 900);
  const observations = [{ id: "o1", locator: where, subjects: [key], kind: "repeat:verdict", summary: v.text, details: { runs: n, asked: o.runs, failed: v.failed, fresh: o.fresh, parallel: o.parallel, timing: t } }];
  for (const f of failures) {
    f.obs = `o${observations.length + 1}`;
    observations.push({ id: f.obs, locator: `${where} · run(s) ${f.runs.slice(0, 30).join(", ")}`.slice(0, 1000), subjects: [key], kind: "repeat:failure", summary: `${f.count} of ${n} runs ended with ${f.status}: ${f.fingerprint.split("\n")[0] || "no output"}`.slice(0, 1000), details: { signature: f.id, status: f.status, fingerprint: f.fingerprint, runs: f.runs } });
  }
  return {
    tool: "repeat",
    title,
    repository: repoName(root),
    revision: out.copy.working && out.copy.changed ? "working-tree" : out.copy.revision,
    command: o.run,
    copy: { ref: o.ref, revision: out.copy.revision, workingTree: out.copy.working, uncommittedFiles: out.copy.changed, text: describe(out.copy, o.ref) },
    mode: { fresh: o.fresh, parallel: o.parallel, untilFail: o.untilFail, timeout: o.timeout, env: Object.keys(o.env) },
    runs: { asked: o.runs, done: n, passed: n - v.failed, failed: v.failed },
    verdict: v,
    failures,
    timing: t,
    pattern: pattern(out.results, o),
    leftovers: out.leftovers,
    kept: out.kept,
    ...(out.folder ? { folder: out.folder } : {}),
    results: out.results.map((r) => ({ run: r.run, copy: r.copy, failed: r.failed, exit: r.exit, signal: r.signal, error: r.error, ms: r.ms, signature: r.signature?.id ?? null })),
    coverage: limits,
    evidence: { scope: "controlled-fixture", method: `repeat.mjs ran the command ${n} time(s) in ${how}, recording each run's exit code, output and wall-clock time.`, limits, subjects: [{ kind: "experiment", key, label: title.slice(0, 200) }], observations },
  };
}

export function toText(r) {
  const out = [`${r.title} · ${r.repository}`, `Copy: ${r.copy.text}; ${r.mode.fresh ? "a new copy for every run" : "the runs share a copy"}${r.mode.parallel > 1 ? `, ${r.mode.parallel} at a time` : ", one after another"}${r.mode.env.length ? `; set ${r.mode.env.join(", ")}` : ""}`, "", r.verdict.text];
  out.push(`Runs: ${r.runs.passed} passed, ${r.runs.failed} failed${r.runs.failed && r.runs.failed <= 40 ? ` (run ${r.results.filter((x) => x.failed).map((x) => x.run).join(", ")})` : ""}.`);
  if (r.pattern) out.push(r.pattern);
  if (r.leftovers?.length) out.push(`The first run left ${r.leftovers.length} new or changed file(s) in the copy (${r.leftovers.slice(0, 5).join(", ")}${r.leftovers.length > 5 ? ", ..." : ""}), so later runs did not start clean. --fresh gives every run a clean copy.`);
  if (r.runs.failed && !r.mode.fresh && r.mode.parallel === 1 && !r.pattern) out.push("To see whether the failures need leftovers, run it again with --fresh; to look for contention, with --parallel.");
  if (r.failures.length) {
    out.push("", `Ways it failed (${r.failures.length})`);
    for (const f of r.failures) {
      out.push(`  [${f.obs}] ${f.count} run(s), ${f.status}: run ${f.runs.slice(0, 20).join(", ")}${f.runs.length > 20 ? ", ..." : ""}`);
      for (const l of f.fingerprint.split("\n").filter(Boolean)) out.push(`      ${l.slice(0, 200)}`);
      const sample = (f.sample.stderr.trim() || f.sample.stdout.trim()).split("\n").filter((l) => l.trim());
      if (sample.length) out.push(`      sample, run ${f.sample.run}:`, ...sample.slice(-8).map((l) => `        ${l.slice(0, 200)}`));
    }
  }
  const t = r.timing;
  if (t) out.push("", `Timing: first (cold) run ${seconds(t.cold)}${r.runs.done > 1 ? `; the ${t.runs} after it: min ${seconds(t.min)}, median ${seconds(t.median)}, p90 ${seconds(t.p90)}, max ${seconds(t.max)}` : ""}.`);
  if (r.kept) out.push("", `Kept the copy of failed run ${r.kept.run}: ${r.kept.copy}`, `Its full output: ${r.kept.stdout} and ${r.kept.stderr}`);
  if (r.folder) out.push("", `Kept every copy in ${r.folder}`);
  out.push("", `Limits: ${r.coverage}`);
  return out.join("\n");
}

/** A --link or --copy value: a path in the repository, or path=from for a folder that lives elsewhere. */
export const folderArg = (v) => (v.includes("=") ? { path: v.slice(0, v.indexOf("=")), from: v.slice(v.indexOf("=") + 1) } : v);

export function parseArgs(argv) {
  const o = { env: {}, link: [], copy: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i], v = () => { if (i + 1 >= argv.length) throw new Error(`${a} needs a value`); return argv[++i]; };
    if (a === "--") { o.run = argv.slice(i + 1); break; }
    else if (a === "--json") o.json = true;
    else if (a === "--keep") o.keep = true;
    else if (a === "--with-secrets") o.secrets = true;
    else if (a === "--fresh") o.fresh = true;
    else if (a === "--until-fail") o.untilFail = true;
    else if (a === "--runs") o.runs = Number(v());
    else if (a === "--parallel") o.parallel = Number(v());
    else if (a === "--timeout") o.timeout = Number(v());
    else if (a === "--ref") o.ref = v();
    else if (a === "--run") o.run = v();
    else if (a === "--root") o.root = v();
    else if (a === "--link" || a === "--copy") o[a.slice(2)].push(folderArg(v()));
    else if (a === "--env") { const kv = v(), at = kv.indexOf("="); if (at < 1) throw new Error(`--env needs KEY=VALUE, not ${kv}`); o.env[kv.slice(0, at)] = kv.slice(at + 1); }
    else if (a === "-h" || a === "--help") o.help = true;
    else throw new Error(a.startsWith("--") ? `Unknown option ${a}` : `Unexpected ${a}. Give the command with --run "<command>", or after --`);
  }
  return o;
}

async function main(argv) {
  const { json, help, root: from, ...o } = parseArgs(argv);
  if (help) { console.log(USAGE); return 0; }
  checkOptions({ runs: 20, parallel: 1, timeout: defaultTimeout(o.run), ...o });
  const root = fs.realpathSync(git(from ? path.resolve(from) : process.cwd(), ["rev-parse", "--show-toplevel"]).trim());
  stopOnSignal();
  const r = report(root, await repeat(root, o));
  process.stdout.write((json ? JSON.stringify(r, null, 2) : toText(r)) + "\n");
  return r.runs.failed ? 1 : 0;
}

if (fs.existsSync(process.argv[1] ?? "") && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).then((code) => { process.exitCode = code; }, (e) => { console.error(String(e.stderr || e.message).trim().split("\n").slice(-3).join("\n")); process.exitCode = 2; });
}
