import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { bisect, report, toText, pickLinear, judge, parseArgs, Assumption, CAUTION } from "../scripts/bisect.mjs";

const run = (dir, ...args) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.invalid", "-c", "commit.gpgsign=false", ...args], { cwd: dir, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
const node = process.execPath;

// check.mjs <bad-from> [skip-at] [flaky]: n.txt holds the commit's number. Fails from <bad-from> on, says "cannot
// test" (125) at [skip-at], and with "flaky" fails only on the second run at a commit.
const CHECK = `import fs from "node:fs";
const n = Number(fs.readFileSync("n.txt", "utf8")), [badFrom, skipAt, flaky] = process.argv.slice(2);
if (n === Number(skipAt)) process.exit(125);
if (n >= Number(badFrom) && (!flaky || process.env.ENGINEER_BISECT_RUN === "2")) { console.error("Error: total is wrong at step " + n); process.exit(1); }
console.log("ok " + n);
`;
// build.mjs <fail-at>: the setup step, which cannot build one commit
const BUILD = 'import fs from "node:fs";\nif (fs.readFileSync("n.txt", "utf8").trim() === process.argv[2]) { console.error("Error: does not build"); process.exit(2); }\n';

/** A repository of `count` commits in a line; commit i has n.txt = i. Returns the folder and the commits, [1] first. */
function line(t, count = 8) {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "engineer-bisect-src-")));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  run(dir, "init", "-q", "-b", "main");
  fs.writeFileSync(path.join(dir, "check.mjs"), CHECK);
  fs.writeFileSync(path.join(dir, "build.mjs"), BUILD);
  const c = [null];
  for (let i = 1; i <= count; i++) {
    fs.writeFileSync(path.join(dir, "n.txt"), `${i}\n`);
    run(dir, "add", "-A");
    run(dir, "commit", "-qm", `step ${i}`);
    c.push(run(dir, "rev-parse", "HEAD").trim());
  }
  return { dir, c };
}
const state = (dir) => [run(dir, "status", "--porcelain"), run(dir, "rev-parse", "HEAD"), run(dir, "for-each-ref"), fs.existsSync(path.join(dir, ".git", "BISECT_LOG"))].join("|");

test("finds the first failing commit without touching the checkout or its bisect state", async (t) => {
  const { dir, c } = line(t);
  const before = state(dir);
  const r = report(dir, await bisect(dir, { good: c[1], bad: "main", run: [node, "check.mjs", "5"] }));
  assert.equal(r.firstBad.sha, c[5]);
  assert.deepEqual([r.firstBad.subject, r.firstBad.files], ["step 5", [{ path: "n.txt", added: 1, deleted: 1 }]]);
  assert.deepEqual(r.lastGood.map((x) => x.sha), [c[4]]);
  assert.deepEqual([r.ambiguous, r.candidates, r.history], [false, 7, "first-parent"]);
  assert.ok(r.testedCandidates < 7 && r.testedCandidates >= 3, `tested ${r.testedCandidates}`);
  const text = toText(r);
  assert.match(text, new RegExp(`First bad commit: ${c[5].slice(0, 7)}  \\d{4}-\\d\\d-\\d\\d  "step 5"\\n  1 file\\(s\\) changed:\\n    n\\.txt  \\+1 −1\\nLast good commit: ${c[4].slice(0, 7)}`));
  assert.match(text, new RegExp(`Ran the command at ${r.testedCandidates} of 7 candidate commit`));
  assert.match(text, /Error: total is wrong at step 5/);
  assert.ok(text.includes(`\n${CAUTION}\n  git show ${c[5].slice(0, 7)}`));
  assert.equal(CAUTION, "Read the diff before calling it the cause.");
  assert.equal(r.evidence.observations[0].kind, "bisect:first-bad");
  assert.equal(state(dir), before);
});

test("a commit that cannot be tested (exit 125) is skipped, and the answer stands when it is not next to the break", async (t) => {
  const { dir, c } = line(t);
  // the middle of the range is tried first, and is the one that cannot be tested
  const r = report(dir, await bisect(dir, { good: c[1], bad: c[8], run: [node, "check.mjs", "6", "4"] }));
  assert.deepEqual([r.tested[2].sha, r.tested[2].verdict], [c[4], "skip"]);
  assert.equal(r.firstBad.sha, c[6]);
  assert.deepEqual(r.skipped.map((s) => s.sha), [c[4]]);
  assert.match(toText(r), new RegExp(`Could not test ${c[4].slice(0, 7)} \\(exit 125: .*\\); the answer does not depend on it`));
});

test("skipped commits right before the break leave a set of candidates, which is listed and not guessed", async (t) => {
  const { dir, c } = line(t);
  const r = report(dir, await bisect(dir, { good: c[1], bad: c[8], run: [node, "check.mjs", "6", "5"] }));
  assert.deepEqual([r.ambiguous, r.firstBad], [true, null]);
  assert.deepEqual(r.candidateSet.map((x) => [x.sha, x.verdict]), [[c[5], "skip"], [c[6], "bad"]]);
  assert.deepEqual(r.lastGood.map((x) => x.sha), [c[4]]);
  const text = toText(r);
  assert.match(text, /No single answer\. The first bad commit is one of these 2/);
  assert.match(text, new RegExp(`${c[5].slice(0, 7)} .*not testable: exit 125`));
  assert.doesNotMatch(text, /First bad commit:/);
  assert.ok(text.includes(CAUTION));
  assert.equal(r.evidence.observations[0].kind, "bisect:candidates");
});

test("it refuses to search when good does not pass or bad does not fail, and says which assumption broke", async (t) => {
  const { dir, c } = line(t);
  const args = { run: [node, "check.mjs", "5"] };
  await assert.rejects(() => bisect(dir, { ...args, good: c[6], bad: c[8] }), (e) => e instanceof Assumption && e.assumption === "good" && /the good revision .* does not pass \(exit 1\)[\s\S]*The assumption that broke: "the command passes at/.test(e.message) && /total is wrong at step 6/.test(e.message));
  await assert.rejects(() => bisect(dir, { ...args, good: c[1], bad: c[3] }), (e) => e instanceof Assumption && e.assumption === "bad" && /the bad revision .* passes[\s\S]*raise --runs \(it was 1\)/.test(e.message));
  await assert.rejects(() => bisect(dir, { ...args, good: c[8], bad: c[1] }), /is newer than --bad/);
  await assert.rejects(() => bisect(dir, { ...args, good: c[1], bad: "nope" }), /--bad nope is not a commit/);
  await assert.rejects(() => bisect(dir, { ...args, good: c[1] }), /Name both ends/);
});

test("--runs repeats the command at each commit for a failure that comes and goes, and says a good verdict is a matter of odds", async (t) => {
  const { dir, c } = line(t, 6);
  const args = { good: c[1], bad: c[6], run: [node, "check.mjs", "4", "0", "flaky"] };
  // one run per commit never sees the failure: bad looks good
  await assert.rejects(() => bisect(dir, args), (e) => e.assumption === "bad");
  const r = report(dir, await bisect(dir, { ...args, runs: 2 }));
  assert.equal(r.firstBad.sha, c[4]);
  assert.match(r.tested.find((x) => x.sha === c[4]).reason, /exit 1 on run 2 of 2/);
  assert.match(r.tested.find((x) => x.sha === c[1]).reason, /passed 2 of 2 runs/);
  assert.match(toText(r), /bad as soon as one run failed, good only when all 2 passed\. A good verdict is a matter of odds/);
  assert.equal(report(dir, await bisect(dir, { good: c[1], bad: c[6], run: [node, "check.mjs", "4"] })).caveat, null);
});

test("--setup runs before the test at each commit, and a commit where it fails is skipped", async (t) => {
  const { dir, c } = line(t);
  const r = report(dir, await bisect(dir, { good: c[1], bad: c[8], setup: `"${node}" build.mjs 4`, run: [node, "check.mjs", "6"] }));
  assert.equal(r.firstBad.sha, c[6]);
  assert.deepEqual(r.skipped.map((s) => [s.sha, s.reason]), [[c[4], "the setup command failed (exit 2)"]]);
  assert.match(r.skipped[0].output, /does not build/);
});

test("the first-parent line stops at the merge that brought the break in; --all-parents finds the commit inside the branch", async (t) => {
  const { dir, c } = line(t, 2);
  const commit = (n, msg) => { fs.writeFileSync(path.join(dir, "n.txt"), `${n}\n`); run(dir, "commit", "-qam", msg); return run(dir, "rev-parse", "HEAD").trim(); };
  run(dir, "checkout", "-q", "-b", "side");
  const s1 = commit(3, "side 1"), s2 = commit(9, "side 2 breaks it"), s3 = commit(10, "side 3");
  run(dir, "checkout", "-q", "main");
  fs.writeFileSync(path.join(dir, "other.txt"), "x");
  run(dir, "add", "-A");
  run(dir, "commit", "-qm", "main work");
  run(dir, "merge", "-q", "--no-ff", "-m", "merge side", "side");
  const merge = run(dir, "rev-parse", "HEAD").trim();
  const args = { good: c[2], bad: "main", run: [node, "check.mjs", "9"] };
  const first = report(dir, await bisect(dir, args));
  assert.deepEqual([first.firstBad.sha, first.candidates, first.firstBad.parents.length], [merge, 2, 2]);
  assert.match(toText(first), /a merge: shown against its first parent/);
  const all = report(dir, await bisect(dir, { ...args, allParents: true }));
  assert.deepEqual([all.firstBad.sha, all.candidates, all.history], [s2, 5, "all-parents"]);
  assert.deepEqual(all.lastGood.map((x) => x.sha), [s1]);
  assert.ok(!all.tested.some((x) => x.sha === s3 && x.verdict === "good"));
  // a good end that came in through the branch is not on the first-parent line
  await assert.rejects(() => bisect(dir, { ...args, good: s1 }), /not on the first-parent line[\s\S]*--all-parents/);
});

test("picking the next commit and judging runs", () => {
  assert.equal(pickLinear(-1, 6), 2);
  assert.equal(pickLinear(-1, 6, new Set([2])), 1);
  assert.equal(pickLinear(-1, 6, new Set([2, 1, 3])), 0);
  assert.equal(pickLinear(3, 4), null);
  assert.equal(pickLinear(1, 4, new Set([2, 3])), null);
  assert.equal(judge([{ exit: 0 }, { exit: 0 }], 2).verdict, "good");
  assert.equal(judge([{ exit: 0 }, { exit: 125 }], 2).verdict, "skip");
  assert.deepEqual(judge([{ exit: null, error: "timed out after 5s" }], 1), { verdict: "bad", reason: "timed out after 5s" });
  assert.equal(judge([{ exit: null, signal: "SIGSEGV" }], 1).reason, "stopped by SIGSEGV");
  assert.deepEqual(parseArgs(["--good", "v1", "--bad", "HEAD", "--runs", "3", "--setup", "npm ci", "--all-parents", "--link", "node_modules", "--run", "npm test"]),
    { link: ["node_modules"], copy: [], good: "v1", bad: "HEAD", runs: 3, setup: "npm ci", allParents: true, run: "npm test" });
});
