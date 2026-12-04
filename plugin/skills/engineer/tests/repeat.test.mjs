import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { repeat, report, toText, normalize, signature, groupFailures, wilson, ruleOfThree, timing, verdict, pattern, parseArgs } from "../scripts/repeat.mjs";

const run = (dir, ...args) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.invalid", "-c", "commit.gpgsign=false", ...args], { cwd: dir, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
const node = process.execPath;
const scratch = (t, name) => { const d = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), `engineer-repeat-${name}-`))); t.after(() => fs.rmSync(d, { recursive: true, force: true })); return d; };
function repo(t, files) {
  const dir = scratch(t, "src");
  for (const [f, text] of Object.entries(files)) fs.writeFileSync(path.join(dir, f), text);
  run(dir, "init", "-q");
  run(dir, "add", "-A");
  run(dir, "commit", "-qm", "fixture");
  return dir;
}
const leftBehind = () => fs.readdirSync(os.tmpdir()).filter((f) => /^engineer-repeat-[A-Za-z0-9]{6}$/.test(f));

// Fails every third time it is run, counting in a file outside the copy, and prints something different every time.
const FLAKY = `import fs from "node:fs";
const n = Number(fs.existsSync(process.env.COUNTER) ? fs.readFileSync(process.env.COUNTER, "utf8") : 0) + 1;
fs.writeFileSync(process.env.COUNTER, String(n));
console.log(new Date().toISOString() + " starting, pid " + process.pid);
if (n % 3 === 0) {
  console.error("AssertionError: expected 2 rows, got 3 (took " + (Math.random() * 90).toFixed(1) + "ms) at 0x" + Math.floor(Math.random() * 1e9).toString(16));
  console.error("    at check (" + process.cwd() + "/flaky.mjs:" + (10 + n) + ":" + n + ")");
  process.exit(1);
}
console.log("ok");
`;

test("output that differs only in times, durations, addresses, temp paths and line numbers has one signature", () => {
  const a = { exit: 1, stdout: "2026-01-02T03:04:05.123Z start\n", stderr: `TypeError: boom at 0x7ffe12ab (${path.join(os.tmpdir(), "x-123", "a.js")}:10:5)\nfinished in 12.5ms, worker 3\n` };
  const b = { exit: 1, stdout: "2026-11-30T23:59:59.001Z start\n", stderr: `\x1b[31mTypeError: boom at 0x10 (${path.join(os.tmpdir(), "y-9", "a.js")}:22:17)\x1b[0m\nfinished in 3 s, worker 11\n` };
  assert.equal(signature(a).id, signature(b).id);
  assert.equal(signature(a).fingerprint, "TypeError: boom at <hex> (<tmp>:<n>)");
  assert.notEqual(signature(a).id, signature({ ...a, exit: 2 }).id, "another exit code is another failure");
  assert.notEqual(signature(a).id, signature({ ...a, stderr: "RangeError: other\n" }).id);
  assert.equal(signature({ exit: null, error: "timed out after 2s", stdout: "half a line 17", stderr: "" }).id, signature({ exit: null, error: "timed out after 2s", stdout: "", stderr: "" }).id);
  // with no error line, the last lines stand in
  assert.equal(signature({ exit: 3, stdout: "one\ntwo\nthree\nfour\n", stderr: "" }).fingerprint, "two\nthree\nfour");
  assert.equal(normalize("at 12:30:01 on 2026-03-04 (1796254751865), id 123e4567-e89b-12d3-a456-426614174000, commit 9f8e7d6c5b4a"), "at <time> on <date> (<time>), id <id>, commit <hex>");
  const groups = groupFailures([{ run: 1, failed: false }, { run: 2, failed: true, ...a }, { run: 3, failed: true, exit: 2, stdout: "", stderr: "Error: other" }, { run: 5, failed: true, ...b }]);
  assert.deepEqual(groups.map((g) => [g.count, g.runs, g.sample.run]), [[2, [2, 5], 2], [1, [3], 3]]);
});

test("the verdict bounds the failure rate and never calls a command not flaky", () => {
  const runs = (bad, n) => Array.from({ length: n }, (_, i) => ({ run: i + 1, failed: bad.includes(i + 1) }));
  const clean = verdict(runs([], 20));
  assert.equal(clean.kind, "always-passed");
  assert.match(clean.text, /Always passed: 20 of 20 runs.*up to about 15% \(3\/20, the "rule of three"\)/);
  assert.equal(ruleOfThree(20), 0.15);
  const flaky = verdict(runs([3, 6, 9], 9));
  assert.match(flaky.text, /^Flaky: failed 3 of 9 runs \(33%\).*between 12% and 65% \(95% Wilson interval\)/);
  assert.match(verdict(runs([1, 2, 3], 3)).text, /^Always failed: 3 of 3 runs/);
  assert.match(verdict(runs([2], 2), 10).text, /Stopped after run 2 of 10/);
  for (const v of [clean, flaky]) assert.doesNotMatch(v.text, /not flaky|is stable|is reliable/i);
  const w = wilson(1, 3);
  assert.ok(Math.abs(w.low - 0.0615) < 0.001 && Math.abs(w.high - 0.7923) < 0.001, JSON.stringify(w));
  assert.deepEqual(wilson(0, 10).low, 0);
  // the first run is the cold one and stays out of the other figures
  assert.deepEqual(timing([900, 10, 30, 20, 40, 50, 60, 70, 80, 90, 100]), { cold: 900, runs: 10, min: 10, median: 55, p90: 90, max: 100 });
  assert.deepEqual(timing([7]), { cold: 7, runs: 1, min: 7, median: 7, p90: 7, max: 7 });
  assert.match(pattern(runs([2, 3, 4], 4), { fresh: false, parallel: 1 }), /Only the first run passed/);
  assert.match(pattern(runs([1], 4), { fresh: false, parallel: 1 }), /Only the first run failed/);
  assert.equal(pattern(runs([2, 3, 4], 4), { fresh: true, parallel: 1 }), null);
});

test("a command that fails one run in three is reported as flaky, with one signature for its noisy failures", async (t) => {
  const dir = repo(t, { "flaky.mjs": FLAKY });
  process.env.COUNTER = path.join(scratch(t, "counter"), "n");
  t.after(() => { delete process.env.COUNTER; });
  const before = [run(dir, "status", "--porcelain"), leftBehind().length];
  const out = await repeat(dir, { run: [node, "flaky.mjs"], runs: 9 });
  const r = report(dir, out);
  assert.deepEqual(r.runs, { asked: 9, done: 9, passed: 6, failed: 3 });
  assert.equal(r.verdict.kind, "flaky");
  assert.equal(r.failures.length, 1, JSON.stringify(r.failures.map((f) => f.fingerprint)));
  assert.deepEqual([r.failures[0].count, r.failures[0].runs, r.failures[0].status], [3, [3, 6, 9], "exit 1"]);
  assert.match(r.failures[0].fingerprint, /^AssertionError: expected 2 rows, got 3 \(took <dur>\) at <hex>$/);
  assert.match(r.failures[0].sample.stderr, /AssertionError/);
  assert.equal(r.timing.runs, 8);
  assert.ok(r.timing.min <= r.timing.median && r.timing.median <= r.timing.p90 && r.timing.p90 <= r.timing.max);
  assert.equal(r.evidence.observations.length, 2);
  const text = toText(r);
  assert.match(text, /Flaky: failed 3 of 9 runs \(33%\)/);
  assert.match(text, /Timing: first \(cold\) run .*; the 8 after it: min .* median .* p90 .* max /);
  // nothing written to the checkout, nothing left in the temp folder
  assert.deepEqual([run(dir, "status", "--porcelain"), leftBehind().length], before);
});

test("--fresh gives every run a clean copy, so a failure that needs leftovers goes away", async (t) => {
  // passes only when the file it writes is not there yet
  const dir = repo(t, { "once.mjs": 'import fs from "node:fs";\nif (fs.existsSync("made.txt")) { console.error("Error: made.txt is already there"); process.exit(1); }\nfs.writeFileSync("made.txt", "x");\n' });
  const shared = report(dir, await repeat(dir, { run: [node, "once.mjs"], runs: 4 }));
  assert.deepEqual(shared.results.map((r) => r.failed), [false, true, true, true]);
  assert.deepEqual(shared.leftovers, ["made.txt"]);
  assert.match(toText(shared), /Only the first run passed[\s\S]*The first run left 1 new or changed file\(s\) in the copy \(made\.txt\)/);
  const fresh = report(dir, await repeat(dir, { run: [node, "once.mjs"], runs: 4, fresh: true }));
  assert.equal(fresh.verdict.kind, "always-passed");
  assert.equal(new Set(fresh.results.map((r) => r.copy)).size, 4);
  assert.equal(fresh.leftovers, null);
  assert.ok(!fs.existsSync(path.join(dir, "made.txt")));
});

test("--parallel runs in several copies at once; --until-fail stops at the first failure and keeps its copy and output; --env reaches the command", async (t) => {
  const probe = 'const n = Number(process.env.ENGINEER_REPEAT_RUN);\nconsole.log("seed " + process.env.SEED + " " + "x".repeat(6000));\nawait new Promise((r) => setTimeout(r, 120));\nif (n === Number(process.env.FAIL_AT)) { console.error("Error: run " + n + " broke"); process.exit(4); }\n';
  const dir = repo(t, { "probe.mjs": probe });
  const wide = await repeat(dir, { run: [node, "probe.mjs"], runs: 6, parallel: 3, env: { SEED: "42", FAIL_AT: "0" } });
  assert.equal(new Set(wide.results.map((r) => r.copy)).size, 3);
  assert.deepEqual(wide.results.map((r) => r.run), [1, 2, 3, 4, 5, 6]);
  assert.match(wide.results[0].stdout, /^seed 42 /);
  assert.match(toText(report(dir, wide)), /Always passed: 6 of 6 runs/);

  const out = await repeat(dir, { run: `"${node}" probe.mjs`, runs: 5, untilFail: true, env: { SEED: "7", FAIL_AT: "2" } });
  t.after(() => fs.rmSync(path.dirname(out.kept.copy), { recursive: true, force: true }));
  assert.deepEqual(out.results.map((r) => [r.run, r.failed, r.exit]), [[1, false, 0], [2, true, 4]]);
  assert.equal(out.kept.run, 2);
  assert.ok(fs.existsSync(path.join(out.kept.copy, "probe.mjs")));
  // the report keeps the start and the end of long output; the kept file has all of it
  assert.equal(fs.readFileSync(out.kept.stdout, "utf8").length, 6000 + "seed 7 \n".length);
  assert.match(fs.readFileSync(out.kept.stderr, "utf8"), /Error: run 2 broke/);
  const text = toText(report(dir, out));
  assert.match(text, /Stopped after run 2 of 5/);
  assert.match(text, /Kept the copy of failed run 2: /);
});

test("a run that times out is a failure with its own signature, and bad options are refused before anything runs", async (t) => {
  const dir = repo(t, { "hang.mjs": "setInterval(() => {}, 1000);\n" });
  const r = report(dir, await repeat(dir, { run: [node, "hang.mjs"], runs: 1, timeout: 0.3 }));
  assert.deepEqual([r.runs.failed, r.failures[0].status], [1, "timed out after 0.3s"]);
  await assert.rejects(() => repeat(dir, { run: [node, "hang.mjs"], runs: 0 }), /--runs must be a whole number/);
  await assert.rejects(() => repeat(dir, { runs: 2 }), /Give the command to run/);
  await assert.rejects(() => repeat(dir, { run: "true", runs: 1, ref: "no-such-ref" }), /no-such-ref|Needed a single revision/);
  assert.deepEqual(parseArgs(["--runs", "5", "--fresh", "--parallel", "2", "--env", "SEED=a=b", "--env", "TZ=UTC", "--link", "node_modules", "--copy", "site/node_modules=../deps", "--", "npm", "test", "--json"]),
    { env: { SEED: "a=b", TZ: "UTC" }, link: ["node_modules"], copy: [{ path: "site/node_modules", from: "../deps" }], runs: 5, fresh: true, parallel: 2, run: ["npm", "test", "--json"] });
  assert.throws(() => parseArgs(["--env", "SEED"]), /KEY=VALUE/);
  assert.throws(() => parseArgs(["npm", "test"]), /after --/);
});
