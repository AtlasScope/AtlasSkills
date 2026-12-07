// measure.mjs: what it counts, what it leaves out, and that it only reads.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import test from "node:test";
import { kindOf } from "../scripts/measure.mjs";
import { ENV, lines, makeRepo, run, tempDir } from "./helpers.mjs";

const json = (dir, args = []) => { const r = run("measure.mjs", [...args, "--json"], { cwd: dir }); assert.equal(r.code, 0, r.err); return JSON.parse(r.out); };

// A small product with a history: one file that keeps changing, one rule kept in two folders, one sweep.
function product() {
  const repo = makeRepo();
  repo.write("billing/invoice.js", lines(120, "invoice"));
  repo.write("billing/tax.js", lines(40, "tax"));
  repo.write("emails/receipt.js", lines(60, "receipt"));
  repo.write("api/routes.js", lines(30, "routes"));
  repo.write("api/routes.test.js", lines(20, "test"));
  repo.write("vendor/lib/big.js", lines(900, "vendored"));
  repo.write("docs/guide.md", lines(50, "doc"));
  repo.commit("start", 300);
  for (let i = 0; i < 4; i++) {
    // The proration rule lives in two folders, so every change to it is made twice.
    fs.appendFileSync(path.join(repo.dir, "billing/invoice.js"), `rule ${i}\n`);
    fs.appendFileSync(path.join(repo.dir, "emails/receipt.js"), `rule ${i}\n`);
    repo.commit(`proration ${i}`, 200 - i);
  }
  fs.appendFileSync(path.join(repo.dir, "billing/invoice.js"), "alone\n");
  repo.commit("invoice only", 100);
  // A small edit that had to visit three folders.
  for (const f of ["billing/tax.js", "emails/receipt.js", "api/routes.js"]) fs.appendFileSync(path.join(repo.dir, f), "currency\n");
  repo.commit("add a currency", 90);
  // A feature: wider still, and far too large to say what a small edit costs.
  for (const f of ["billing/tax.js", "emails/receipt.js", "api/routes.js", "billing/invoice.js"]) fs.appendFileSync(path.join(repo.dir, f), lines(200, "feature"));
  repo.write("jobs/nightly.js", lines(10, "job"));
  repo.commit("a large feature", 80);
  // A formatting sweep over more files than --max-files allows.
  for (let i = 0; i < 8; i++) repo.write(`sweep/f${i}.js`, lines(3, "s"));
  for (const f of ["billing/invoice.js", "billing/tax.js"]) fs.appendFileSync(path.join(repo.dir, f), "// formatted\n");
  repo.commit("reformat everything", 70);
  return repo;
}

test("a path is code, a test, or left out: by extension, by folder and by name", () => {
  assert.equal(kindOf("src/pay/charge.ts"), "code");
  assert.equal(kindOf("src/pay/charge.test.ts"), "test");
  assert.equal(kindOf("tests/unit/charge.py"), "test");
  assert.equal(kindOf("pkg/charge_test.go"), "test");
  assert.equal(kindOf("node_modules/x/index.js"), null);
  assert.equal(kindOf("web/dist/app.js"), null);
  assert.equal(kindOf("build/release.mjs"), "code", "a tracked build folder is source, not output");
  assert.equal(kindOf("src/target/index.ts"), "code");
  assert.equal(kindOf("api/user_pb2.py"), null);
  assert.equal(kindOf("static/app.min.js"), null);
  assert.equal(kindOf("README.md"), null);
  assert.equal(kindOf("package-lock.json"), null);
});

test("hotspots, scattered edits and files that change together come from the history, with sweeps left out", () => {
  const repo = product();
  const m = json(repo.dir, ["--max-files", "8"]);
  assert.equal(m.leftOutAsSweeps, 1);
  assert.equal(m.changesRead, 8);
  assert.equal(m.hotspots[0].file, "billing/invoice.js");
  assert.equal(m.hotspots[0].changes, 7);   // every change but the sweep
  assert.ok(!m.hotspots.some((h) => /vendor|test|\.md$/.test(h.file)), "vendored code, tests and documents are not hotspots");
  // The three-folder currency edit outranks the wider feature, which is too large to count as an edit.
  assert.equal(m.scattered[0].subject, "add a currency");
  assert.equal(m.scattered[0].folders, 3);
  assert.ok(!m.scattered.some((c) => c.subject === "a large feature"));
  const pair = m.together[0];
  assert.deepEqual([pair.a, pair.b], ["billing/invoice.js", "emails/receipt.js"]);
  assert.equal(pair.together, 6);   // the first commit, four proration edits and the feature
  assert.ok(!m.together.some((p) => path.dirname(p.a) === path.dirname(p.b)), "files in one folder are not reported as a pair");
  const billing = m.areas.find((a) => a.area === "billing");
  assert.equal(billing.codeFiles, 2);
  assert.ok(billing.codeLines > 360);
  assert.equal(m.areas.find((a) => a.area === "api").testFiles, 1);
  assert.ok(!m.areas.some((a) => a.area.startsWith("vendor") || a.area === "docs"));
});

test("when every wide change is large, the scattered list falls back to them", () => {
  const repo = makeRepo();
  repo.write("a/one.js", lines(5)); repo.commit("one", 40);
  repo.write("b/two.js", lines(5)); repo.commit("two", 30);
  repo.write("a/one.js", lines(700, "y")); repo.write("b/two.js", lines(700, "y"));
  repo.commit("rewrite both", 20);
  const m = json(repo.dir);
  assert.deepEqual(m.scattered.map((c) => c.subject), ["rewrite both"]);
  assert.ok(m.scattered[0].lines > 500);
});

test("paths limit the report, changes are still judged by everything they touched, and a path outside is a usage error", () => {
  const repo = product();
  const m = json(repo.dir, ["billing", "--max-files", "8"]);
  assert.deepEqual(m.scopes, ["billing"]);
  assert.ok(m.hotspots.every((h) => h.file.startsWith("billing/")));
  assert.ok(m.areas.every((a) => a.area.startsWith("billing")));
  assert.ok(m.typical.shareLeavingScope > 0.5, "most billing changes also touched another folder");
  assert.ok(m.scattered[0].outside > 0);
  assert.ok(m.together.every((p) => p.a.startsWith("billing/") || p.b.startsWith("billing/")));
  // From inside a folder, a relative path means what the shell means by it.
  const inside = json(path.join(repo.dir, "billing"), ["."]);
  assert.deepEqual(inside.scopes, ["billing"]);
  const one = json(repo.dir, ["billing/tax.js"]);
  assert.equal(one.size.codeFiles, 1);
  const outside = run("measure.mjs", [".."], { cwd: repo.dir });
  assert.equal(outside.code, 2);
  assert.match(outside.err, /outside the checkout/);
});

test("--depth sets how deep an area is", () => {
  const repo = makeRepo();
  repo.write("src/pay/charge.js", lines(10)); repo.write("src/pay/refund.js", lines(10)); repo.write("src/mail/send.js", lines(10)); repo.write("top.js", lines(3));
  repo.commit("start", 5);
  assert.deepEqual(json(repo.dir).areas.map((a) => a.area).sort(), ["(top level)", "src"]);
  assert.deepEqual(json(repo.dir, ["--depth", "2"]).areas.map((a) => a.area).sort(), ["(top level)", "src/mail", "src/pay"]);
  assert.deepEqual(json(repo.dir, ["src"]).areas.map((a) => a.area).sort(), ["src/mail", "src/pay"]);
});

test("it only reads: the checkout is unchanged, and awkward files do not stop it", () => {
  const repo = product();
  repo.write("notes/has space.js", lines(4));
  repo.write("notes/café.js", lines(4));
  fs.symlinkSync("billing", path.join(repo.dir, "link.js"));
  repo.commit("awkward names", 5);
  fs.rmSync(path.join(repo.dir, "api/routes.js"));               // tracked, deleted from the working tree
  const before = repo.git("status", "--porcelain");
  const listing = fs.readdirSync(repo.dir).sort().join("\n");
  const m = json(repo.dir, ["--max-files", "8"]);
  assert.equal(repo.git("status", "--porcelain"), before);
  assert.equal(fs.readdirSync(repo.dir).sort().join("\n"), listing);
  const notes = m.areas.find((a) => a.area === "notes");
  assert.equal(notes.codeFiles, 2, "names with a space and a non-ASCII letter are read as they are");
  assert.equal(notes.codeLines, 8);
});

test("a checkout reached through a symlink measures the same, with paths given either way", () => {
  const repo = product();
  const link = path.join(tempDir(), "link");
  fs.symlinkSync(repo.dir, link);
  const direct = json(repo.dir, ["billing"]);
  const through = json(link, ["billing"]);
  assert.deepEqual(through.hotspots, direct.hotspots);
  assert.deepEqual(json(repo.dir, [path.join(link, "billing")]).scopes, ["billing"]);
});

test("a repository override left in the environment does not send it to another repository", () => {
  const repo = product();
  const other = makeRepo();
  other.write("elsewhere.js", lines(5)); other.commit("other", 3);
  const r = run("measure.mjs", ["--json"], { cwd: repo.dir, env: { GIT_DIR: path.join(other.dir, ".git"), GIT_WORK_TREE: other.dir } });
  assert.equal(r.code, 0, r.err);
  assert.equal(fs.realpathSync(JSON.parse(r.out).root), repo.dir);
});

test("a shallow clone says its history is partial", () => {
  const repo = product();
  const dest = path.join(tempDir(), "shallow");
  const r = spawnSync("git", ["clone", "-q", "--depth", "1", `file://${repo.dir}`, dest], { encoding: "utf8", env: ENV });
  assert.equal(r.status, 0, r.stderr);
  assert.equal(json(dest).shallow, true);
  assert.match(run("measure.mjs", [], { cwd: dest }).out, /shallow clone/);
  assert.equal(json(repo.dir).shallow, false);
});

test("usage errors exit 2 with a plain message, and no history is an answer, not an error", () => {
  const repo = makeRepo();
  repo.write("a.js", lines(3)); repo.commit("old", 900);
  assert.equal(run("measure.mjs", ["--top", "0"], { cwd: repo.dir }).code, 2);
  assert.equal(run("measure.mjs", ["--nope"], { cwd: repo.dir }).code, 2);
  const nowhere = run("measure.mjs", [], { cwd: tempDir() });
  assert.equal(nowhere.code, 2);
  assert.match(nowhere.err, /not inside a Git checkout/);
  const quiet = run("measure.mjs", ["--since", "1 month ago"], { cwd: repo.dir });
  assert.equal(quiet.code, 0);
  assert.match(quiet.out, /No change touched this code in that time/);
});

test("a file whose name Git would quote keeps its history", { skip: process.platform === "win32" }, () => {
  const repo = makeRepo();
  const odd = 'src/a "quoted" name.js';
  for (let i = 0; i < 3; i++) { repo.write(odd, lines(10 + i)); repo.write("lib/other.js", lines(5 + i)); repo.commit(`edit ${i}`, 10 - i); }
  const m = JSON.parse(run("measure.mjs", ["--json"], { cwd: repo.dir }).out);
  assert.deepEqual(m.hotspots.map((h) => [h.file, h.changes]).sort(), [["lib/other.js", 3], [odd, 3]]);
});
