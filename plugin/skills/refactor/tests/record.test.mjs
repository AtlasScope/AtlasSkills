import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { run, makeRepo, lines } from "./helpers.mjs";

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
  assert.match(run("record.mjs", ["status", p.folder]).out, /The record and Git disagree \(2\)/);
});

test("a recorded commit that is not on the current branch is flagged, and a settled record passes", () => {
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
  assert.match(before.problems[0].problems.join(" "), /is not on the current branch/);
  p.git("merge", "-q", "--no-edit", "unit/pay");
  const after = run("record.mjs", ["check", p.folder]);
  assert.equal(after.code, 0, after.out);
  assert.match(after.out, /Every unit has a verdict and the record agrees with Git/);
});
