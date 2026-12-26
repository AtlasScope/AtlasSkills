#!/usr/bin/env node
// Which commit broke it? Given a revision where a command passes and a later one where it fails, finds the first
// commit where it starts failing, by running the command at commits in between in a throwaway clone. The
// checkout, its branch and any `git bisect` in progress there are never touched.
//
//   node bisect.mjs --good <rev> --bad <rev> [--runs <n>] [--setup "<command>"] [--all-parents] [--timeout <s>]
//                   [--link <path>]... [--copy <path>]... [--root <repo>] [--keep] [--with-secrets] [--json]
//                   (--run "<command>" | -- <program> [args...])
//
//   --good, --bad   a revision where the command passes, and a later one where it fails. Both are run first: if
//                   good does not pass or bad does not fail, it stops and says which assumption broke
//   --runs          run the command this many times at each commit, for a failure that comes and goes: a commit is
//                   bad as soon as one run fails, and good only when all of them pass (default 1). Each run gets
//                   ENGINEER_BISECT_RUN, its number at that commit starting at 1
//   --setup         a command to run at each commit before the test, such as an install or a build. If it fails,
//                   the commit is skipped as one that cannot be tested
//   --all-parents   search every commit between good and bad, through merged branches, the way `git bisect` picks
//                   them. The default follows the first-parent line only: one step per merge or squashed pull
//                   request on the branch, which is usually what broke it and takes fewer runs
//   --timeout       seconds per command (default 120; 1200 for xcodebuild, 600 for swift build or test); a run that times out counts as a failure
//   --link/--copy   an ignored folder such as node_modules, linked or copied in from the checkout (path, or path=from)
//
// The command's exit code decides, as with `git bisect run`: 0 is good, 125 means "this commit cannot be tested"
// and skips it, anything else is bad. When skipped commits sit right before the first failing one, the answer is
// one of several commits: they are all listed, and none is picked.
// It answers "where did this command start failing", for one command on this machine. That commit is where to
// look, not yet the cause: the report ends by saying so.
// One clone is reused for every commit. Tracked files are reset and untracked files removed between commits;
// ignored files (build output, caches) stay, as they do under `git bisect`, so use --setup to rebuild.
// Exit code: 0 when it found one first bad commit, 1 when skipped commits leave several candidates, 2 when it
// could not run or a starting assumption was wrong.
//
// The clone lives in the system temp folder and is deleted afterwards (--keep leaves it). Nothing is written to
// the checkout itself, except through folders named in --link. This is isolation of files, not a sandbox:
// commands keep network access, credentials in the environment and anything else the user's account allows.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { git, repoName, makeCopy, placeFolders, environment, runCommand, scrubPaths, clip, stopOnSignal, envNote, defaultTimeout, checkXcodeCopy } from "./case.mjs";
import { folderArg, ruleOfThree } from "./repeat.mjs";

const USAGE = 'Usage: node bisect.mjs --good <rev> --bad <rev> [--runs <n>] [--setup "<command>"] [--all-parents] [--timeout <s>] [--link <path>]... [--copy <path>]... [--root <repo>] [--keep] [--with-secrets] [--json] (--run "<command>" | -- <program> [args...])';
const SKIP = 125;
export const CAUTION = "Read the diff before calling it the cause.";

/** The untested position nearest the middle between a known good (lo) and a known bad (hi), or null when none is left. */
export function pickLinear(lo, hi, skipped = new Set()) {
  const mid = Math.floor((lo + hi) / 2);
  for (let d = 0; d < hi - lo; d++) for (const i of [mid - d, mid + d]) if (i > lo && i < hi && !skipped.has(i)) return i;
  return null;
}

/** What one or more runs at a commit say about it: good, bad or skip, with the reason. */
export function judge(runs, wanted) {
  for (const [i, r] of runs.entries()) {
    const nth = wanted > 1 ? ` on run ${i + 1} of ${wanted}` : "";
    if (r.error) return { verdict: "bad", reason: `${r.error}${nth}` };
    if (r.exit === SKIP) return { verdict: "skip", reason: `exit ${SKIP}: the command said this commit cannot be tested` };
    if (r.exit !== 0) return { verdict: "bad", reason: `${r.signal ? `stopped by ${r.signal}` : `exit ${r.exit}`}${nth}` };
  }
  return { verdict: "good", reason: wanted > 1 ? `passed ${runs.length} of ${runs.length} runs` : "exit 0" };
}

/** Good did not pass, or bad did not fail: the search would be meaningless, so it stops. `assumption` says which. */
export class Assumption extends Error {
  constructor(which, message) { super(message); this.assumption = which; }
}

function commitInfo(root, sha) {
  const [hash, date, subject, parents] = git(root, ["show", "-s", "--format=%H%x00%aI%x00%s%x00%P", sha]).trim().split("\0");
  const p = (parents || "").split(" ").filter(Boolean);
  const raw = p.length ? git(root, ["diff", "--numstat", "--no-renames", "-z", p[0], hash]) : git(root, ["diff-tree", "--root", "--numstat", "--no-renames", "-r", "-z", "--no-commit-id", hash]);
  const files = raw.split("\0").filter(Boolean).map((l) => { const [a, d, ...f] = l.split("\t"); return { path: f.join("\t"), added: a === "-" ? null : Number(a), deleted: d === "-" ? null : Number(d) }; });
  return { sha: hash, date, subject, parents: p, files };
}

export function checkOptions(o) {
  const okRun = typeof o.run === "string" ? o.run.trim() : Array.isArray(o.run) && o.run.length && o.run.every((x) => typeof x === "string");
  if (!okRun) throw new Error('Give the command to run: --run "<command>", or -- <program> [args...]');
  if (!o.good || !o.bad) throw new Error("Name both ends: --good <a revision where it passes> --bad <a later one where it fails>");
  if (!Number.isInteger(o.runs) || o.runs < 1 || o.runs > 1000) throw new Error("--runs must be a whole number from 1 to 1000");
  if (!(Number.isFinite(o.timeout) && o.timeout > 0 && o.timeout <= 3600)) throw new Error("--timeout is 1 to 3600 seconds");
  if (o.setup !== null && !(typeof o.setup === "string" && o.setup.trim())) throw new Error('--setup needs a command, such as "npm ci"');
  return o;
}

export async function bisect(root, options) {
  const o = checkOptions({ runs: 1, timeout: defaultTimeout(options.run), setup: null, allParents: false, link: [], copy: [], keep: false, ...options });
  checkXcodeCopy(root, o.run, o);
  const resolve = (ref, what) => { try { return git(root, ["rev-parse", "--verify", "--end-of-options", `${ref}^{commit}`]).trim(); } catch { throw new Error(`--${what} ${ref} is not a commit in this repository`); } };
  const good = resolve(o.good, "good"), bad = resolve(o.bad, "bad");
  if (good === bad) throw new Error("--good and --bad are the same commit");
  const reaches = (a, b) => { try { git(root, ["merge-base", "--is-ancestor", a, b]); return true; } catch { return false; } };
  if (!reaches(good, bad)) throw new Error(reaches(bad, good) ? `--good ${o.good} is newer than --bad ${o.bad}. Swap them: good is the older commit where the command passes.` : `--good ${o.good} is not an ancestor of --bad ${o.bad}, so there is no line of commits from one to the other. Use their common ancestor (git merge-base) as good if the command passes there.`);
  // the commits that could be the first bad one, oldest first; the bad end is the last of them
  let line = null;
  if (!o.allParents) {
    const chain = git(root, ["rev-list", "--first-parent", bad]).split("\n").filter(Boolean), at = chain.indexOf(good);
    if (at < 0) throw new Error(`--good ${o.good} is not on the first-parent line of --bad ${o.bad}: it came in through a merged branch. Use --all-parents to search merged branches too.`);
    line = chain.slice(0, at).reverse();
  }
  const total = line ? line.length : git(root, ["rev-list", "--count", bad, `^${good}`]).trim() * 1;

  const base = fs.mkdtempSync(path.join(os.tmpdir(), "engineer-bisect-"));
  const dir = path.join(base, "copy");
  const tested = new Map();
  try {
    makeCopy(root, bad, dir);
    placeFolders(root, dir, o);
    const dirs = [fs.realpathSync(dir), dir];
    const placed = [...o.link, ...o.copy].map((l) => (typeof l === "string" ? l : l.path));
    const env = environment(o.secrets ? "inherit" : "guarded");
    const tail = (r) => clip(scrubPaths(r.stderr.trim() || r.stdout.trim(), dirs)).split("\n").filter((l) => l.trim()).slice(-12).join("\n");
    const test = async (sha) => {
      if (tested.has(sha)) return tested.get(sha);
      git(dir, ["-c", "advice.detachedHead=false", "checkout", "--quiet", "--force", "--detach", sha]);
      git(dir, ["clean", "-ffdq", ...placed.flatMap((p) => ["-e", `/${p}`])]);
      const started = Date.now();
      let res;
      const setup = o.setup ? await runCommand(o.setup, { cwd: dir, env, timeout: o.timeout }) : null;
      if (setup && (setup.exit !== 0 || setup.error)) res = { verdict: "skip", reason: `the setup command failed (${setup.error ?? (setup.signal ? `stopped by ${setup.signal}` : `exit ${setup.exit}`)})`, runs: 0, output: tail(setup) };
      else {
        const runs = [];
        for (let i = 0; i < o.runs; i++) {
          runs.push(await runCommand(o.run, { cwd: dir, env: { ...env, ENGINEER_BISECT_RUN: String(i + 1) }, timeout: o.timeout }));
          if (judge(runs, o.runs).verdict !== "good") break;
        }
        res = { ...judge(runs, o.runs), runs: runs.length, output: tail(runs.at(-1)) };
      }
      res = { sha, ...res, ms: Date.now() - started };
      tested.set(sha, res);
      return res;
    };

    // the two assumptions everything else rests on
    const g = await test(good);
    if (g.verdict !== "good") throw new Assumption("good", `Stopped before bisecting: the good revision ${o.good} (${good.slice(0, 7)}) ${g.verdict === "skip" ? "could not be tested" : "does not pass"} (${g.reason}).\nThe assumption that broke: "the command passes at ${o.good}". Pick an older commit where it passes, or check that the command and --setup work in a clean copy.${g.output ? `\nIts last output:\n${g.output}` : ""}`);
    const b = await test(bad);
    if (b.verdict !== "bad") throw new Assumption("bad", `Stopped before bisecting: the bad revision ${o.bad} (${bad.slice(0, 7)}) ${b.verdict === "skip" ? `could not be tested (${b.reason})` : `passes (${b.reason})`}.\nThe assumption that broke: "the command fails at ${o.bad}". ${b.verdict === "skip" ? "Check that the command and --setup work in a clean copy." : `If the failure comes and goes, raise --runs (it was ${o.runs}). If it needs uncommitted changes or files outside the repository, this clean copy does not have them.`}${b.output ? `\nIts last output:\n${b.output}` : ""}`);

    let candidates;
    if (line) {
      let lo = -1, hi = line.length - 1;
      const skipped = new Set();
      for (let mid; (mid = pickLinear(lo, hi, skipped)) !== null;) {
        const t = await test(line[mid]);
        if (t.verdict === "good") lo = mid;
        else if (t.verdict === "bad") hi = mid;
        else skipped.add(mid);
      }
      candidates = line.slice(lo + 1, hi + 1);
    } else {
      let worst = bad;
      const goods = [good], skipped = new Set();
      for (;;) {
        const order = git(dir, ["rev-list", "--bisect-all", worst, ...goods.map((x) => `^${x}`)]).split("\n").filter(Boolean).map((l) => l.split(" ")[0]);
        const pick = order.find((c) => c !== worst && !skipped.has(c));
        if (!pick) break;
        const t = await test(pick);
        if (t.verdict === "good") goods.push(pick);
        else if (t.verdict === "bad") worst = pick;
        else skipped.add(pick);
      }
      candidates = git(dir, ["rev-list", "--topo-order", "--reverse", worst, ...goods.map((x) => `^${x}`)]).split("\n").filter(Boolean);
    }
    const set = new Set(candidates);
    const info = candidates.map((c) => ({ ...commitInfo(root, c), ...(tested.has(c) ? { verdict: tested.get(c).verdict, reason: tested.get(c).reason } : {}) }));
    // the good commits right before the candidates: on the first-parent line, the one before the oldest
    const before = [...new Set(info.flatMap((c) => (line ? c.parents.slice(0, 1) : c.parents)).filter((p) => !set.has(p)))];
    return {
      options: o, good, bad, total, history: line ? "first-parent" : "all-parents",
      tested: [...tested.values()],
      candidates: info,
      lastGood: before.map((p) => commitInfo(root, p)),
      ...(o.keep ? { folder: base } : {}),
    };
  } finally {
    if (!o.keep) fs.rmSync(base, { recursive: true, force: true, maxRetries: 3 });
  }
}

const short = (s) => (s ? s.slice(0, 7) : "?");
const runText = (r) => (Array.isArray(r) ? r.join(" ") : r);
const oneLine = (c) => `${short(c.sha)}  ${c.date.slice(0, 10)}  "${c.subject}"`;

export function report(root, out) {
  const o = out.options;
  const ambiguous = out.candidates.length > 1;
  const firstBad = ambiguous ? null : out.candidates[0];
  const inRange = new Set(out.tested.map((t) => t.sha));
  inRange.delete(out.good);
  const skipped = out.tested.filter((t) => t.verdict === "skip");
  const caveat = o.runs > 1 ? `Each commit was run up to ${o.runs} times: bad as soon as one run failed, good only when all ${o.runs} passed. A good verdict is a matter of odds: a commit that fails less often than about ${Math.round(ruleOfThree(o.runs) * 100)}% of the time (3/${o.runs}) can pass ${o.runs} runs in a row, and one wrong "good" moves the answer to a later commit.` : null;
  const limits = [
    envNote(o.secrets ? "inherit" : "guarded"),
    `One command, run at ${out.tested.length} commit(s) in one temporary clone that was reset between commits (tracked files restored, untracked files removed, ignored files such as build output left in place).`,
    out.history === "first-parent" ? "Only the first-parent line from good to bad was searched: a merge or squashed pull request counts as one commit, and commits inside a merged branch were not tested (--all-parents searches them)." : "Every commit between good and bad was a candidate, through merged branches, picked the way git bisect picks them.",
    "It assumes one change from passing to failing between good and bad. If the command broke, was fixed and broke again, this finds one of the breaks.",
    o.runs > 1 ? "" : "Each commit was run once: a failure that comes and goes can make a bad commit look good (--runs repeats the command at each commit).",
    "The first bad commit is where the command's result changed on this machine. It may have exposed a fault that was already there.",
    "Commands kept network access and the environment; folders named in --link were shared with the checkout and are the same at every commit.",
  ].filter(Boolean).join(" ");
  const title = `Bisect: ${runText(o.run)}`.slice(0, 180), key = `bisect:${runText(o.run).slice(0, 100)}`;
  const files = (firstBad?.files ?? []).slice(0, 20).map((f) => f.path);
  const summary = ambiguous
    ? `The command passes at ${short(out.lastGood[0]?.sha ?? out.good)} and fails at ${short(out.candidates.at(-1).sha)}; the first bad commit is one of ${out.candidates.length} (${out.candidates.map((c) => short(c.sha)).join(", ")}), because the ones before the last could not be tested.`
    : `The command first fails at ${oneLine(firstBad)}, and passes at the commit before it (${out.lastGood.map((c) => short(c.sha)).join(", ")}).`;
  return {
    tool: "bisect",
    title,
    repository: repoName(root),
    revision: out.bad,
    command: o.run,
    setup: o.setup,
    good: { ref: o.good, sha: out.good },
    bad: { ref: o.bad, sha: out.bad },
    history: out.history,
    runsPerCommit: o.runs,
    candidates: out.total,
    testedCandidates: inRange.size,
    tested: out.tested,
    ambiguous,
    firstBad,
    candidateSet: out.candidates,
    lastGood: out.lastGood,
    skipped,
    caveat,
    caution: CAUTION,
    ...(out.folder ? { folder: out.folder } : {}),
    coverage: limits,
    evidence: {
      scope: "controlled-fixture",
      method: `bisect.mjs ran the command at ${out.tested.length} commit(s) between ${out.good} and ${out.bad} (${out.history} history) in a temporary clone, after confirming that it passes at the first and fails at the second.`,
      limits,
      subjects: [{ kind: "experiment", key, label: title.slice(0, 200) }, ...files.map((f) => ({ kind: "file", key: f, label: path.posix.basename(f) }))],
      observations: [{ id: "o1", locator: `${runText(o.run)} · ${short(out.good)}..${short(out.bad)} (${out.history})`.slice(0, 1000), subjects: [key, ...files], kind: ambiguous ? "bisect:candidates" : "bisect:first-bad", summary, details: { good: out.good, bad: out.bad, candidates: out.candidates.map((c) => c.sha), lastGood: out.lastGood.map((c) => c.sha), tested: out.tested.map((t) => ({ sha: t.sha, verdict: t.verdict, reason: t.reason })), runsPerCommit: o.runs } }],
    },
  };
}

export function toText(r) {
  const count = (f) => (f.added === null ? "binary" : `+${f.added} −${f.deleted}`);
  const filesOf = (c, pad = "    ") => [...c.files.slice(0, 30).map((f) => `${pad}${f.path}  ${count(f)}`), ...(c.files.length > 30 ? [`${pad}... and ${c.files.length - 30} more`] : [])];
  const out = [`${r.title} · ${r.repository}`, `Good: ${r.good.ref} (${short(r.good.sha)}) passes. Bad: ${r.bad.ref} (${short(r.bad.sha)}) fails. ${r.candidates} commit(s) could be the first bad one (${r.history === "first-parent" ? "first-parent line" : "all history between them"}).`, ""];
  if (r.firstBad) {
    const c = r.firstBad;
    out.push(`First bad commit: ${oneLine(c)}`, `  ${c.files.length} file(s) changed${c.parents.length > 1 ? " (a merge: shown against its first parent)" : ""}:`, ...filesOf(c));
  } else {
    out.push(`No single answer. The first bad commit is one of these ${r.candidateSet.length}: the command fails at the last, and the ones before it could not be tested.`);
    for (const c of r.candidateSet) out.push(`  ${oneLine(c)}  ${c.verdict === "bad" ? "fails" : c.verdict === "skip" ? `not testable: ${c.reason}` : "not tested"}; ${c.files.length} file(s)`);
    out.push("Make one of them testable (a --setup command, or a test command that does not exit 125 there) to narrow it down.");
  }
  out.push(`Last good commit: ${r.lastGood.map(oneLine).join("; ") || "none found"}`);
  out.push("", `Ran the command at ${r.testedCandidates} of ${r.candidates} candidate commit(s), and at the good end to confirm it: ${r.tested.map((t) => `${short(t.sha)} ${t.verdict === "skip" ? "skipped" : t.verdict}`).join(", ")}.`);
  const aside = r.skipped.filter((s) => r.firstBad || !r.candidateSet.some((c) => c.sha === s.sha));
  if (aside.length) out.push(`Could not test ${aside.map((s) => `${short(s.sha)} (${s.reason})`).join(", ")}; the answer does not depend on ${aside.length === 1 ? "it" : "them"}.`);
  if (r.caveat) out.push(r.caveat);
  const bad = r.tested.find((t) => t.sha === (r.firstBad ?? r.candidateSet.at(-1)).sha);
  if (bad?.output) out.push("", `How it fails at ${short(bad.sha)} (${bad.reason}):`, ...bad.output.split("\n").slice(-8).map((l) => `  ${l.slice(0, 200)}`));
  out.push("", r.caution, r.firstBad ? `  git show ${short(r.firstBad.sha)}` : `  git log -p ${short(r.lastGood[0]?.sha ?? r.good.sha)}..${short(r.candidateSet.at(-1).sha)}`);
  if (r.folder) out.push("", `Kept the clone in ${r.folder}`);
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
    else if (a === "--all-parents") o.allParents = true;
    else if (a === "--good") o.good = v();
    else if (a === "--bad") o.bad = v();
    else if (a === "--runs") o.runs = Number(v());
    else if (a === "--timeout") o.timeout = Number(v());
    else if (a === "--setup") o.setup = v();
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
  checkOptions({ runs: 1, timeout: defaultTimeout(o.run), setup: null, ...o });
  const root = fs.realpathSync(git(from ? path.resolve(from) : process.cwd(), ["rev-parse", "--show-toplevel"]).trim());
  stopOnSignal();
  const r = report(root, await bisect(root, o));
  process.stdout.write((json ? JSON.stringify(r, null, 2) : toText(r)) + "\n");
  return r.ambiguous ? 1 : 0;
}

if (fs.existsSync(process.argv[1] ?? "") && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).then((code) => { process.exitCode = code; }, (e) => { console.error(e instanceof Assumption ? e.message : String(e.stderr || e.message).trim().split("\n").slice(-3).join("\n")); process.exitCode = 2; });
}
