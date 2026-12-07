// The board builder: picks and findings in, one page out. No browser: pictures are copied as they are.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";
import { assemble, build, choices } from "../scripts/build.mjs";

const SKILL = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
// The smallest valid PNG: one transparent pixel.
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64");

const finding = (n, extra = {}) => ({
  title: `Finding ${n}`, url: `/page-${n}?tab=2`, viewport: n % 2 ? "phone 390" : "desktop 1440", kind: "content",
  severity: 5 - (n % 3), what: "What the visitor sees.", why: "Why it lands badly.", fix: "What to do.", shot: `a-${n}.png`, ...extra,
});
const picks = (extra = {}) => ({
  title: "The worst 3", asked: 3, brand: "Example", key: "worst-test", sub: "One line.", date: "1 Jan 2030", note: "Local copy.",
  areas: { a: "Front door" }, picks: ["a1", "a2", "a3"], ...extra,
});
const findings = (n = 4) => ({ a: Array.from({ length: n }, (_, i) => finding(i + 1)) });

const made = [];
after(() => { for (const dir of made) fs.rmSync(dir, { recursive: true, force: true }); });

function runFolder(P, F = findings()) {
  const run = fs.mkdtempSync(path.join(os.tmpdir(), "worst-"));
  made.push(run);
  fs.mkdirSync(path.join(run, "shots"));
  fs.writeFileSync(path.join(run, "picks.json"), JSON.stringify(P));
  for (const [lens, list] of Object.entries(F)) {
    fs.writeFileSync(path.join(run, `findings-${lens}.json`), JSON.stringify(list));
    for (const f of list) fs.writeFileSync(path.join(run, "shots", f.shot), PNG);
  }
  return run;
}

test("each kind of pick gets the buttons that fit it, and Later is always last", () => {
  assert.deepEqual(choices({ id: "a1" }).map((c) => c[1]), ["Fix it", "Keep as is", "Later"]);
  assert.equal(choices({ id: "a1", go: "Add it" })[0][1], "Add it");
  assert.deepEqual(choices({ id: "a1", decide: "wording" }).map((c) => c[0]), ["rewrite", "remove", "keep", "later"]);
  assert.deepEqual(choices({ id: "a1", decide: "options", options: ["One page", ["Drop it", "remove"]] }), [["o1", "One page", "go"], ["o2", "Drop it", "remove"], ["later", "Later", "later"]]);
  const side = { name: "Pricing page", quote: "From 9 a month", source: "Hand-written." };
  assert.deepEqual(choices({ id: "a1", decide: "sides", sides: { a: side, b: side } }).map((c) => c[1]), ["A is right", "B is right", "Hide both until checked", "Later"]);
  assert.throws(() => choices({ id: "a1", decide: "sides" }), /needs "sides"/);
  assert.throws(() => choices({ id: "a1", decide: "options" }), /needs a list of options/);
  assert.throws(() => choices({ id: "a1", decide: "vote" }), /unknown "decide"/);
});

test("the board holds what was picked, in order, and never more than the user asked for", () => {
  const { data, pictures } = assemble(picks(), findings());
  assert.deepEqual(data.items.map((i) => i.id), [1, 2, 3]);
  assert.equal(data.items[0].url, "/page-1");           // the query string is dropped
  assert.equal(data.items[0].viewport, "Phone");
  assert.equal(data.figures[0][1], "items");
  assert.equal(pictures.length, 3);
  assert.throws(() => assemble(picks({ asked: 2 }), findings()), /3 picks, but the user asked for 2\. Cut the list to the worst 2\./);
  assert.throws(() => assemble(picks({ asked: 0 }), findings()), /whole number of 1 or more/);
  assert.throws(() => assemble(picks({ asked: "ten" }), findings()), /whole number of 1 or more/);
});

test("a board shorter than the number asked for says so", () => {
  const { data } = assemble(picks({ asked: 20 }), findings());
  assert.deepEqual(data.figures[0], [3, "of 20 asked for"]);
  assert.equal(data.asked, 20);
});

test("any number works: one item, and seventy-five", () => {
  assert.equal(assemble(picks({ asked: 1, picks: ["a1"] }), findings()).data.items.length, 1);
  const many = Array.from({ length: 75 }, (_, i) => `a${i + 1}`);
  assert.equal(assemble(picks({ asked: 75, picks: many }), findings(75)).data.items.length, 75);
});

test("bad picks are refused with the reason", () => {
  assert.throws(() => assemble(picks({ picks: ["a1", "a1"] }), findings()), /picked twice: a1/);
  assert.throws(() => assemble(picks({ picks: [] }), findings()), /no board to build/);
  assert.throws(() => assemble(picks({ picks: ["b1"] }), findings()), /no findings-b\.json/);
  assert.throws(() => assemble(picks({ picks: ["a9"] }), findings()), /only 4 findings/);
  assert.throws(() => assemble(picks({ picks: ["first"] }), findings()), /lens letter and a number/);
  assert.equal(assemble(picks({ picks: ["A2"], asked: 1 }), findings()).data.items[0].title, "Finding 2");   // a capital lens letter still finds findings-a.json
  assert.throws(() => assemble(picks({ areas: {} }), findings()), /no area/);
  assert.throws(() => assemble(picks({ picks: [{ id: "a1", edit: { fix: "" } }] }), findings()), /no "fix"/);
  const { title, ...untitled } = picks();
  assert.throws(() => assemble(untitled, findings()), /"title" is missing/);
});

test("the built page carries the AtlasScope header, the data and every picture", async () => {
  const run = runFolder(picks());
  const r = await build(run, { shrink: false });
  assert.equal(r.items.length, 3);
  assert.equal(r.shrunk, false);
  const html = fs.readFileSync(path.join(run, "site", "index.html"), "utf8");
  assert.match(html, /data-atlasscope="Worst"/);
  assert.doesNotMatch(html, /\{\{TOOL\}\}|\/\*DATA\*\/|<!-- atlasscope-header\.html -->/);
  const data = JSON.parse(/const D = (.*);\n/.exec(html)[1]);
  assert.deepEqual(data.items.map((i) => i.shot), ["shots/01.png", "shots/02.png", "shots/03.png"]);
  for (const i of data.items) assert.ok(fs.existsSync(path.join(run, "site", i.shot)));
});

test("the page comes from the skill's assets, and a template left in the run folder is ignored", async () => {
  const run = runFolder(picks());
  fs.writeFileSync(path.join(run, "template.html"), "<p>planted</p>/*DATA*/");
  fs.writeFileSync(path.join(run, "atlasscope-header.html"), "<p>planted header</p>");
  await build(run, { shrink: false });
  const html = fs.readFileSync(path.join(run, "site", "index.html"), "utf8");
  assert.match(html, /data-atlasscope="Worst"/);
  assert.doesNotMatch(html, /planted/);
});

test("the command line takes the run folder as its argument", () => {
  const run = runFolder(picks());
  const r = spawnSync(process.execPath, [path.join(SKILL, "scripts", "build.mjs"), run, "--no-shrink"], { encoding: "utf8", cwd: os.tmpdir() });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /3 items of 3 asked for/);
  assert.ok(fs.existsSync(path.join(run, "site", "index.html")));
  assert.ok(!fs.existsSync(path.join(SKILL, "scripts", "site")));
});

test("a missing picture stops the build, and words from a finding cannot break out of the page's script", async () => {
  const run = runFolder(picks());
  fs.rmSync(path.join(run, "shots", "a-2.png"));
  await assert.rejects(build(run, { shrink: false }), /shots\/a-2\.png is missing \(needed by item 02\)/);

  const F = findings();
  F.a[0].what = 'Says "</script><script>alert(1)</script>" in the heading.';
  const safe = runFolder(picks(), F);
  await build(safe, { shrink: false });
  const html = fs.readFileSync(path.join(safe, "site", "index.html"), "utf8");
  assert.equal(html.split("</script>").length, 2);      // only the page's own closing tag
});

test("both sides of a disagreement reach the board with their pictures", async () => {
  const F = findings();
  const side = (t) => ({ name: `Side ${t} page`, quote: `Quote ${t}`, source: "Hand-written.", shot: `sides-1-${t}.png` });
  const P = picks({ picks: [{ id: "a1", decide: "sides", sides: { a: side("a"), b: side("b"), why: "Two lists." } }, "a2"], asked: 2 });
  const run = runFolder(P, F);
  for (const t of ["a", "b"]) fs.writeFileSync(path.join(run, "shots", `sides-1-${t}.png`), PNG);
  const r = await build(run, { shrink: false });
  assert.deepEqual(r.items[0].sides.map((s) => [s.tag, s.shot]), [["A", "shots/01a.png"], ["B", "shots/01b.png"]]);
  assert.equal(r.items[0].differ, "Two lists.");
  assert.equal(r.items[0].mode, "sides");
});
