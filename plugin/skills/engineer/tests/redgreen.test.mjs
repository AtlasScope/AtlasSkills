import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { redgreen, report, toText, classify, notACheck, isTestPath, parseArgs } from "../scripts/redgreen.mjs";

const run = (dir, ...args) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.invalid", "-c", "commit.gpgsign=false", ...args], { cwd: dir, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
const node = process.execPath;
const BUG = "export const add = (a, b) => a - b;\n", FIX = "export const add = (a, b) => a + b;\n";
const testOf = (a, b, sum, from = "./lib.mjs", name = "add") => `import assert from "node:assert/strict";\nimport { ${name} } from "${from}";\nassert.equal(${name}(${a}, ${b}), ${sum});\nconsole.log("ok");\n`;

/** A committed library with a bug, then the uncommitted change: files to write over it. */
function repo(t, change) {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "engineer-redgreen-src-")));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.writeFileSync(path.join(dir, "lib.mjs"), BUG);
  run(dir, "init", "-q");
  run(dir, "add", "-A");
  run(dir, "commit", "-qm", "fixture");
  for (const [f, text] of Object.entries(change)) { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), text); }
  return dir;
}
const cmd = [node, "lib.test.mjs"];

test("proved: the new test fails on the base with only the test laid on top, and passes with the change", async (t) => {
  const dir = repo(t, { "lib.mjs": FIX, "lib.test.mjs": testOf(1, 2, 3) });
  const before = run(dir, "status", "--porcelain");
  const r = report(dir, await redgreen(dir, { run: cmd }));
  assert.deepEqual([r.outcome, r.proved, r.red.exit, r.green.exit], ["proved", true, 1, 0]);
  assert.deepEqual([r.tests, r.changeFiles], [[{ path: "lib.test.mjs", deleted: false }], ["lib.mjs"]]);
  const text = toText(r);
  assert.match(text, /Proved: the test fails without the change \(exit 1\) and passes with it\..*heuristic/);
  assert.match(text, /AssertionError|Expected values to be strictly equal/);
  assert.equal(r.evidence.observations.length, 2);
  assert.equal(run(dir, "status", "--porcelain"), before);
  assert.equal(fs.readFileSync(path.join(dir, "lib.mjs"), "utf8"), FIX);
});

test("a test that passes without the change does not test it", async (t) => {
  // 2 - 0 and 2 + 0 are both 2: the bug and the fix agree
  const dir = repo(t, { "lib.mjs": FIX, "lib.test.mjs": testOf(2, 0, 2) });
  const r = report(dir, await redgreen(dir, { run: cmd }));
  assert.deepEqual([r.outcome, r.proved, r.red.exit, r.green.exit], ["passes-without-change", false, 0, 0]);
  assert.match(toText(r), /Not proved: the test passes without the change, so it does not test it/);
});

test("a test that fails with the change is reported as not fixed", async (t) => {
  const dir = repo(t, { "lib.mjs": "export const add = (a, b) => a * b;\n", "lib.test.mjs": testOf(1, 2, 3) });
  const r = report(dir, await redgreen(dir, { run: cmd }));
  assert.deepEqual([r.outcome, r.proved, r.green.exit], ["fails-with-change", false, 1]);
  assert.match(toText(r), /Not proved: the test fails with the change \(exit 1\)/);
});

test("a red run that cannot import a file only the change has is not evidence yet", async (t) => {
  const dir = repo(t, { "sum.mjs": "export const sum = (a, b) => a + b;\n", "lib.test.mjs": testOf(1, 2, 3, "./sum.mjs", "sum") });
  const r = report(dir, await redgreen(dir, { run: cmd }));
  assert.deepEqual([r.outcome, r.proved, r.green.exit], ["red-not-evidence", false, 0]);
  assert.notEqual(r.red.exit, 0);
  assert.match(r.why.line, /^Error \[ERR_MODULE_NOT_FOUND\]: Cannot find module/);
  const text = toText(r);
  assert.match(text, /Not proved yet: without the change the run failed \(exit 1\), but not because a check failed\..*This reading of the output is a heuristic\./);
  assert.match(text, /\[o1\] red[\s\S]*ERR_MODULE_NOT_FOUND/);
});

test("--tests names the files, a helper included; --base reaches a change that is already committed", async (t) => {
  const dir = repo(t, { "lib.mjs": FIX, "check/add.mjs": testOf(1, 2, 3, "../lib.mjs").replace('console.log("ok")', 'import { label } from "./helper.mjs";\nconsole.log(label)'), "check/helper.mjs": 'export const label = "sum";\n' });
  // nothing here looks like a test by name
  await assert.rejects(() => redgreen(dir, { run: [node, "check/add.mjs"] }), /No added or changed test file found against HEAD \(3 other file\(s\) differ\)/);
  // without the helper the red copy cannot load the test
  assert.equal((await redgreen(dir, { run: [node, "check/add.mjs"], tests: ["check/add.mjs"] })).result.outcome, "red-not-evidence");
  const named = await redgreen(dir, { run: [node, "check/add.mjs"], tests: ["check/"] });
  assert.deepEqual([named.result.outcome, named.tests.map((x) => x.path).sort(), named.change], ["proved", ["check/add.mjs", "check/helper.mjs"], ["lib.mjs"]]);
  run(dir, "add", "-A");
  run(dir, "commit", "-qm", "the change");
  // against HEAD nothing differs any more; the commit before the change is the base
  const same = report(dir, await redgreen(dir, { run: [node, "check/add.mjs"], tests: ["check"] }));
  assert.equal(same.outcome, "passes-without-change");
  assert.match(toText(same), /Nothing but the test files differs from HEAD/);
  assert.equal((await redgreen(dir, { run: [node, "check/add.mjs"], tests: ["check"], base: "HEAD~1" })).result.outcome, "proved");
});

test("test files are recognised by name, and load failures by their messages, across ecosystems", () => {
  for (const p of ["src/a.test.ts", "a.spec.js", "pkg/thing_test.go", "tests/unit/x.rs", "app/test_views.py", "src/__tests__/a.jsx", "spec/models/user.rb", "test/Foo.java", "a.test.mjs"]) assert.equal(isTestPath(p), true, p);
  for (const p of ["src/a.ts", "testing.md", "latest/x.js", "contest.py", "src/attest.js", "test_data.json"]) assert.equal(isTestPath(p), false, p);
  const loads = [
    "Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/x/sum.mjs' imported from /x/lib.test.mjs",
    "SyntaxError: The requested module './lib.mjs' does not provide an export named 'sum'",
    "src/a.test.ts(3,21): error TS2307: Cannot find module './sum' or its corresponding type declarations.",
    "ModuleNotFoundError: No module named 'app.sum'",
    "ImportError: cannot import name 'total' from 'app.sum'",
    "ERROR collecting tests/test_sum.py",
    "./sum_test.go:9:7: undefined: Sum\nFAIL\texample.com/app [build failed]",
    "error[E0432]: unresolved import `crate::sum`",
    "SumTest.java:7: error: cannot find symbol",
    "/x/Tests/SumTests.swift:2:8: error: no such module 'Sum'",
    "sh: jest: command not found",
    "collected 0 items",
  ];
  for (const out of loads) assert.ok(notACheck({ exit: 1, stdout: "", stderr: out }), out);
  for (const out of ["AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:\n\n-1 !== 3", "--- FAIL: TestSum (0.00s)\n    sum_test.go:10: got -1, want 3", "assert add(1, 2) == 3\nE   assert -1 == 3", "thread 'tests::sum' panicked at src/lib.rs:9:5:\nassertion `left == right` failed"]) assert.equal(notACheck({ exit: 1, stdout: out, stderr: "" }), null, out);
  assert.equal(notACheck({ exit: null, error: "timed out after 5s" }).reason, "timed out after 5s");
  assert.equal(notACheck({ exit: 127 }).reason, "the command itself could not be started");
  assert.equal(notACheck({ exit: 1, stderr: "x\n  Error: Cannot find module './sum'  \ny" }).line, "Error: Cannot find module './sum'");
  // the four results
  const pass = { exit: 0 }, fail = { exit: 1, stdout: "", stderr: "AssertionError: 1 !== 2" };
  assert.deepEqual([classify(fail, pass), classify(pass, pass), classify(fail, fail), classify(pass, fail), classify({ exit: 1, stderr: "SyntaxError: Unexpected identifier" }, pass)].map((x) => x.outcome), ["proved", "passes-without-change", "fails-with-change", "fails-with-change", "red-not-evidence"]);
  assert.match(classify(pass, fail).text, /the change may be what breaks it/);
  assert.deepEqual(parseArgs(["--tests", "a.test.js", "b.test.js", "--base", "main", "--run", "npm test"]), { link: [], copy: [], tests: ["a.test.js", "b.test.js"], base: "main", run: "npm test" });
  assert.throws(() => parseArgs(["--tests", "--run", "x"]), /at least one path/);
});

test("a green run that never reached a check is reported as could not run, with the way to bring dependencies in", () => {
  // What a JavaScript project prints when the throwaway copy has no node_modules: both runs stop before any test.
  const missing = { exit: 1, stdout: "", stderr: "Error [ERR_MODULE_NOT_FOUND]: Cannot find package 'vitest' imported from /copy/vitest.config.mts" };
  const r = classify(missing, missing);
  assert.equal(r.outcome, "green-not-evidence");
  assert.equal(r.proved, false);
  assert.match(r.text, /could not run/);
  assert.match(r.text, /--link node_modules/);
  assert.doesNotMatch(r.text, /does not make it pass yet/);
  // a real failed check with the change is still "fails with the change"
  assert.equal(classify({ exit: 0 }, { exit: 1, stderr: "AssertionError: 1 !== 2" }).outcome, "fails-with-change");
});
