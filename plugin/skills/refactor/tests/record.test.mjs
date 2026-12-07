import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { run, makeRepo, lines, tempDir } from "./helpers.mjs";

function project() {
  const r = makeRepo();
  r.write("pay/charge.go", lines(1200));
  r.write("pay/refund.go", lines(900));
  r.write("pay/charge_test.go", lines(300));
  r.write("ship/label.go", lines(2600));
  r.write("web/page.go", lines(2700));
  r.write("gen/api.pb.go", lines(4000));
  r.write("README.md", "docs\n");
  r.write(".gitignore", "scratch/\n");
  const base = r.commit("start");
  const folder = path.join(r.dir, "docs/refactor");
  return { ...r, base, folder };
}
const rec = (p) => JSON.parse(fs.readFileSync(path.join(p.folder, "record.json"), "utf8"));
const settleStages = (folder) => { for (const s of ["target", "between", "sweep"]) run("record.mjs", ["stage", folder, s, "--state", "done", "--how", "done for the test"]); };

test("init lists every code and test file at the starting commit in exactly one unit", () => {
  const p = project();
  const out = run("record.mjs", ["init", p.folder]);
  assert.equal(out.code, 0, out.err);
  assert.match(out.out, /Recorded 3 units, 7,700 lines/);
  assert.match(out.out, /1 generated, vendored or built files are outside the record/);
  const r = rec(p);
  assert.equal(r.base, p.base);
  assert.deepEqual(r.units.map((u) => u.id).sort(), ["pay", "ship", "web"]);
  assert.deepEqual(r.units.flatMap((u) => u.files).sort(), ["pay/charge.go", "pay/charge_test.go", "pay/refund.go", "ship/label.go", "web/page.go"]);
  assert.ok(r.units.every((u) => u.state === "todo"));
  assert.match(fs.readFileSync(path.join(p.folder, "RECORD.md"), "utf8"), /\| `pay` \| todo \|/);
  assert.equal(run("record.mjs", ["init", p.folder]).code, 2, "a second init refuses");
});

test("a record in a folder Git ignores says so", () => {
  const p = project();
  const out = run("record.mjs", ["init", path.join(p.dir, "scratch/refactor")]);
  assert.match(out.out, /Git ignores scratch\/refactor\. The record exists only in this checkout/);
});

test("a verdict needs its evidence: reshaped needs proof and how, left needs a reason", () => {
  const p = project();
  run("record.mjs", ["init", p.folder]);
  assert.equal(run("record.mjs", ["set", p.folder, "pay", "--state", "reshaped"]).code, 2);
  assert.equal(run("record.mjs", ["set", p.folder, "ship", "--state", "left"]).code, 2);
  assert.equal(run("record.mjs", ["set", p.folder, "pay", "--state", "sorted"]).code, 2);
  assert.equal(run("record.mjs", ["set", p.folder, "nope", "--state", "left", "--how", "x"]).code, 2);
  assert.equal(run("record.mjs", ["set", p.folder, "pay", "--left", "ship/label.go: not mine"]).code, 2);
  const ok = run("record.mjs", ["set", p.folder, "pay", "--state", "reshaped", "--proof", "run", "--how", "golden master, 40 cases identical",
    "--found", "refund rounds half down | charge rounds half up", "--left", "pay/refund.go: already one job, pinned by tests"]);
  assert.equal(ok.code, 0, ok.err);
  assert.equal(run("record.mjs", ["decide", p.folder, "Tests", "are", "the", "proof", "and", "stay", "as", "they", "are"]).code, 0);
  const md = fs.readFileSync(path.join(p.folder, "RECORD.md"), "utf8");
  assert.match(md, /\| `pay` \| reshaped \| run \| golden master, 40 cases identical \| refund rounds half down \\\| charge rounds half up \|/);
  assert.match(md, /- `pay\/refund.go`: already one job, pinned by tests/);
  assert.match(md, /Tests are the proof and stay as they are/);
  assert.match(run("record.mjs", ["show", p.folder, "pay"]).out, /pay\/refund.go {3}\(left: already one job/);
});

test("status checks the record against Git and check exits 1 while anything is open", () => {
  const p = project();
  run("record.mjs", ["init", p.folder]);
  p.commit("record");
  assert.equal(run("record.mjs", ["check", p.folder]).code, 1, "three units undecided");

  // pay: really reshaped, with a new helper file in its folder. ship: marked reshaped, never touched.
  // web: marked left, but edited. tools/: a new folder no unit owns.
  p.write("pay/charge.go", lines(1100));
  p.write("pay/money/round.go", lines(80));
  p.write("web/page.go", lines(2701));
  p.write("tools/gen.go", lines(20));
  const landed = p.commit("reshape pay");
  run("record.mjs", ["set", p.folder, "pay", "--state", "reshaped", "--proof", "run", "--how", "tests and golden master", "--commit", landed]);
  run("record.mjs", ["set", p.folder, "ship", "--state", "reshaped", "--proof", "read", "--how", "read only"]);
  run("record.mjs", ["set", p.folder, "web", "--state", "left", "--how", "already clear"]);
  const s = JSON.parse(run("record.mjs", ["status", p.folder, "--json"]).out);
  assert.deepEqual(s.states, { todo: 0, doing: 0, reshaped: 2, left: 1, deferred: 0, out: 0 });
  assert.deepEqual(s.proof, { run: 1, checked: 0, read: 1, none: 0 });
  assert.deepEqual(s.unaccounted, ["tools/gen.go"]);
  const problems = Object.fromEntries(s.problems.map((x) => [x.unit, x.problems.join(" ")]));
  assert.match(problems.ship, /marked reshaped, but none of its files changed/);
  assert.match(problems.web, /marked left, but 1 of its files changed/);
  assert.equal(problems.pay, undefined, "a new file inside the unit's folder belongs to it");
  assert.deepEqual(s.unchangedWithoutReason.find((x) => x.unit === "pay").files.sort(), ["pay/charge_test.go", "pay/refund.go"]);
  assert.equal(run("record.mjs", ["check", p.folder]).code, 1);
  const text = run("record.mjs", ["status", p.folder]).out;
  assert.match(text, /The record and Git disagree \(2\)/);
  assert.match(text, /--adopt <file or folder>/, "it says how to give a new file to a unit");
});

test("a new folder or file is adopted by a unit, one reason covers the rest, and the record then passes", () => {
  const p = project();
  run("record.mjs", ["init", p.folder]);
  p.commit("record");
  p.write("pay/charge.go", lines(1100));
  p.write("money/round.go", lines(80));
  p.write("cmd.go", lines(10));
  const landed = p.commit("reshape pay, with a shared money folder");
  run("record.mjs", ["set", p.folder, "ship", "--state", "left", "--how", "one job, clear"]);
  run("record.mjs", ["set", p.folder, "web", "--state", "left", "--how", "one job, clear"]);
  assert.deepEqual(JSON.parse(run("record.mjs", ["status", p.folder, "--json"]).out).unaccounted.sort(), ["cmd.go", "money/round.go"]);
  assert.equal(run("record.mjs", ["set", p.folder, "pay", "--adopt", path.join(p.dir, "nope")]).code, 2, "the path must exist");
  assert.equal(run("record.mjs", ["set", p.folder, "ship", "--adopt", path.join(p.dir, "pay/charge.go")]).code, 2, "a file another unit owns is refused");
  const set = run("record.mjs", ["set", p.folder, "pay", "--state", "reshaped", "--proof", "run", "--how", "tests", "--commit", landed,
    "--adopt", path.join(p.dir, "money"), "--adopt", "cmd.go", "--left-rest", "read: already one job each"], { cwd: p.dir });
  assert.equal(set.code, 0, set.err);
  assert.match(set.out, /2 unchanged file\(s\) given the reason/);
  p.write("money/cents.go", lines(5));
  settleStages(p.folder);
  const after = run("record.mjs", ["check", p.folder]);
  assert.equal(after.code, 0, after.out);
  assert.match(run("record.mjs", ["show", p.folder, "pay"]).out, /pay\/refund.go {3}\(left: read: already one job each\)/);
});

test("a campaign is not finished while the target, the pass between units or the sweep is unsettled", () => {
  const p = project();
  const init = run("record.mjs", ["init", p.folder]);
  assert.match(init.out, /Before a unit is reshaped, the target/);
  for (const u of ["pay", "ship", "web"]) run("record.mjs", ["set", p.folder, u, "--state", "left", "--how", "already meets the target"]);
  const open = run("record.mjs", ["check", p.folder]);
  assert.equal(open.code, 1, "every unit has a verdict, and the stages do not");
  assert.match(open.out, /Stages not settled \(3\): target, between, sweep/);
  assert.equal(run("record.mjs", ["stage", p.folder, "target", "--state", "done"]).code, 2, "a stage needs how");
  assert.equal(run("record.mjs", ["stage", p.folder, "pilot", "--state", "done", "--how", "x"]).code, 2);
  run("record.mjs", ["stage", p.folder, "target", "--state", "done", "--how", "two designs, replay 3.1 against 1.4 places per change, piloted on pay, ship, web"]);
  run("record.mjs", ["stage", p.folder, "between", "--state", "stopped", "--how", "budget spent; the money rule is still in pay and ship"]);
  run("record.mjs", ["stage", p.folder, "sweep", "--state", "stopped", "--how", "follows the pass between units"]);
  const closed = run("record.mjs", ["check", p.folder]);
  assert.equal(closed.code, 0, closed.out);
  assert.match(closed.out, /Stopped, not done: between, sweep\. Say so in the report/);
  assert.match(fs.readFileSync(path.join(p.folder, "RECORD.md"), "utf8"), /\*\*between\*\* \(stopped\).*budget spent/);
  const one = path.join(p.dir, "docs/one");
  run("record.mjs", ["init", one, path.join(p.dir, "pay")]);
  assert.deepEqual(JSON.parse(run("record.mjs", ["status", one, "--json"]).out).stages.map((s) => s.state), ["todo", "stopped", "stopped"], "one unit has nothing between units");
});

test("a file added beside loose files in a split folder belongs to that folder's unit", () => {
  const r = makeRepo();
  r.write("main.go", lines(40));
  r.write("a/x.go", lines(2000));
  r.write("a/y.go", lines(1500));
  r.write("b/z.go", lines(2500));
  r.commit("start");
  const folder = path.join(r.dir, "docs/refactor");
  run("record.mjs", ["init", folder]);
  r.write("util.go", lines(12));
  r.write("fresh/new.go", lines(5));
  r.write("b/helper.go", lines(5));
  run("record.mjs", ["set", folder, "b", "--state", "left", "--how", "clear"]);
  const s = JSON.parse(run("record.mjs", ["status", folder, "--json"]).out);
  assert.deepEqual(s.unaccounted, ["fresh/new.go"], "code not yet staged is seen: the loose file has a unit, the new folder has none");
  assert.match(s.problems.find((x) => x.unit === "b").problems.join(" "), /marked left, but 1 of its files changed \(b\/helper.go\)/);
  run("record.mjs", ["set", folder, "*", "--found", "path C:\\tmp | kept"]);
  assert.ok(fs.readFileSync(path.join(folder, "RECORD.md"), "utf8").includes("path C:\\\\tmp \\| kept"), "backslashes and bars are both escaped in the table");
  assert.match(run("record.mjs", ["set", folder, "nope"]).err, /in quotes/);
});

test("work that has not landed fails the check, and a squashed landing passes with its commit worth a look", () => {
  const p = project();
  run("record.mjs", ["init", p.folder, path.join(p.dir, "pay")]);
  p.commit("record");
  p.git("checkout", "-q", "-b", "unit/pay");
  p.write("pay/charge.go", lines(1000));
  p.write("pay/refund.go", lines(880));
  p.write("pay/charge_test.go", lines(301));
  const side = p.commit("reshape pay on a branch");
  p.git("checkout", "-q", "main");
  run("record.mjs", ["set", p.folder, "pay", "--state", "reshaped", "--proof", "checked", "--how", "compiler-verified renames", "--commit", side]);
  const before = JSON.parse(run("record.mjs", ["status", p.folder, "--json"]).out);
  assert.match(before.problems[0].problems.join(" "), /none of its files changed/, "the work is not on this branch yet");
  assert.match(before.notes[0].notes.join(" "), /not in this branch's history/);
  assert.equal(run("record.mjs", ["check", p.folder]).code, 1);
  p.git("merge", "-q", "--squash", "unit/pay");
  p.commit("pay, squashed");
  settleStages(p.folder);
  const squashed = run("record.mjs", ["check", p.folder]);
  assert.equal(squashed.code, 0, squashed.out);
  assert.match(squashed.out, /Worth a look, and does not fail the check \(1\)/);
  assert.match(squashed.out, /Every unit has a verdict and the record agrees with Git/);
  run("record.mjs", ["set", p.folder, "pay", "--commit", "HEAD"], { cwd: p.dir });
  assert.doesNotMatch(run("record.mjs", ["check", p.folder]).out, /Worth a look/);
});
