import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { survey, toText, shape, looksLikeFix, sinceDate, sourceAndTest, stronglyConnected, skipReason } from "../scripts/survey.mjs";
import { assemble } from "../scripts/bundle.mjs";

const SCRIPT = fileURLToPath(new URL("../scripts/survey.mjs", import.meta.url));
const write = (dir, f, text) => { fs.mkdirSync(path.join(dir, path.dirname(f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), text); };
const run = (dir, who, ...args) => execFileSync("git", ["-c", `user.name=${who}`, "-c", `user.email=${who}@example.invalid`, "-c", "commit.gpgsign=false", ...args], { cwd: dir, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
const commit = (dir, who, msg, files) => { for (const [f, t] of Object.entries(files)) write(dir, f, t); run(dir, who, "add", "-A"); run(dir, who, "commit", "-qm", msg); };

// A large, deeply nested module; n changes one line so each commit is a real change.
const core = (n) => ["export function x(a) {", ...Array.from({ length: 12 }, (_, i) => `${"  ".repeat(1 + (i % 6))}if (a > ${i + n}) { a -= ${i}; }`), "  return a;", "}", "export function y(a) {", "  return x(a) + 1;", "}", ""].join("\n");

/**
 * The history, oldest first:
 *   1     carol  everything (57 files, so it is left out as a broad commit too)
 *   2-9   alice  src/core.js alone, eight times, two of them fixes   (hotspot, widely imported, one author)
 *   10-15 bob    src/price.js + config/rates.json + tests/price.test.js   (no reference between any of them)
 *   16-19 carol  src/lonely.js + src/tax.js, four times   (one short of the minimum)
 *   20    carol  a formatting sweep over 45 files, lonely.js and tax.js among them
 *   21    carol  the import cycle changes once
 */
function fixture() {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "engineer-survey-")));
  run(dir, "carol", "init", "-q", "-b", "main");
  const bulk = (v) => Object.fromEntries(Array.from({ length: 43 }, (_, i) => [`bulk/f${i}.js`, `export const v${i} = ${v};\n`]));
  commit(dir, "carol", "start", {
    "src/core.js": core(0),
    "src/a.js": 'import { b1 } from "./b.js";\nimport { x } from "./core.js";\nexport const a1 = () => x(b1);\nexport const a2 = 2;\n',
    "src/b.js": 'import { a1, a2 } from "./a.js";\nimport { y } from "./core.js";\nexport const b1 = 1;\nexport const b2 = () => y(a1() + a2);\n',
    "src/shim.js": 'export { x, y } from "./core.js";\n',
    "src/price.js": "export const price = (n) => n * 1;\n",
    "config/rates.json": '{ "rate": 1 }\n',
    "tests/price.test.js": "// runs the command line; imports nothing\nconst expected = 1;\n",
    "src/lonely.js": "export const lonely = 0;\n",
    "src/tax.js": "export const tax = 0;\n",
    "package-lock.json": "{}\n",
    "README.md": "# fixture\n",
    ...bulk(0),
  });
  for (let i = 1; i <= 8; i++) commit(dir, "alice", i % 4 === 0 ? `Fix rounding ${i}` : `core ${i}`, { "src/core.js": core(i) });
  for (let i = 1; i <= 6; i++) commit(dir, "bob", `rates ${i}`, { "src/price.js": `export const price = (n) => n * ${i + 1};\n`, "config/rates.json": `{ "rate": ${i + 1} }\n`, "tests/price.test.js": `// runs the command line; imports nothing\nconst expected = ${i + 1};\n`, "package-lock.json": `{ "v": ${i} }\n` });
  for (let i = 1; i <= 4; i++) commit(dir, "carol", `pair ${i}`, { "src/lonely.js": `export const lonely = ${i};\n`, "src/tax.js": `export const tax = ${i};\n` });
  commit(dir, "carol", "format everything", { ...bulk(1), "src/lonely.js": "export const lonely = 9;\n", "src/tax.js": "export const tax = 9;\n" });
  commit(dir, "carol", "cycle", { "src/a.js": 'import { b1 } from "./b.js";\nimport { x } from "./core.js";\nexport const a1 = () => x(b1);\nexport const a2 = 3;\n' });
  return dir;
}

let dir, r;
before(() => { dir = fixture(); r = survey(dir, { minFanIn: 3 }); });
after(() => fs.rmSync(dir, { recursive: true, force: true }));

test("the small parts: indentation, fix subjects, dates, test pairs, skipped files, connected groups", () => {
  assert.deepEqual((({ lines, maxDepth, meanDepth, deepestLine }) => ({ lines, maxDepth, meanDepth, deepestLine }))(shape("a\n    b\n        c\n\n    d\n")), { lines: 4, maxDepth: 2, meanDepth: 1, deepestLine: 3 });
  assert.equal(shape("a\n\tb\n\t\tc\n").maxDepth, 2);
  for (const s of ["Fix login", "hotfix: x", "Revert \"y\"", "a regression in z", "BUG 12"]) assert.ok(looksLikeFix(s), s);
  for (const s of ["Add prefix option", "Install page: fewer words"]) assert.ok(!looksLikeFix(s), s);
  assert.equal(sinceDate("12 months"), "12 months ago");
  assert.equal(sinceDate("2026-01-01"), "2026-01-01");
  assert.ok(sourceAndTest("src/price.js", "tests/price.test.js"));
  assert.ok(!sourceAndTest("src/price.js", "src/tax.js"));
  assert.deepEqual(["yarn.lock", "vendor/x.js", "a.min.js", "logo.png", "README.md", "src/a.ts"].map((p) => skipReason(p)), ["lock", "vendored", "minified", "binary", "documents", null]);
  assert.deepEqual(stronglyConnected(new Map([["a", ["b"]], ["b", ["c"]], ["c", ["a", "d"]], ["d", []]])), [["a", "b", "c"]]);
});

test("the formatting sweep is left out of every count, and nothing is written", () => {
  assert.equal(r.window.commits, 21);
  assert.deepEqual(r.window.excluded.map((c) => [c.files, c.subject]), [[45, "format everything"], [54, "start"]]);
  assert.equal(r.window.counted, 19);
  assert.equal(r.files.skipped.lock, 1);
  assert.equal(r.files.skipped.documents, 1);
  assert.equal(run(dir, "carol", "status", "--porcelain"), "");
  // four shared commits without the sweep: under the minimum, so the pair is not reported ...
  assert.ok(!r.coupling.some((c) => c.a === "src/lonely.js"));
  // ... and counting the broad commits (the sweep and the first commit) is what would have pushed it over
  const loose = survey(dir, { minFanIn: 3, maxCommitFiles: 100 });
  assert.equal(loose.window.excluded.length, 0);
  assert.equal(loose.window.counted, 21);
  assert.ok(loose.coupling.some((c) => c.a === "src/lonely.js" && c.b === "src/tax.js" && c.shared === 6));
});

test("the hotspot leads, with its churn, shape, authors and fix share", () => {
  const h = r.hotspots[0];
  assert.equal(h.path, "src/core.js");
  assert.deepEqual([h.score, h.commits, h.authors, h.fixCommits, h.fixShare, h.fanIn], [100, 8, 1, 2, 0.25, 3]);
  assert.equal(h.maxDepth, 6);
  assert.match(h.anchor, /^src\/core\.js:\d+$/);
  assert.ok(r.hotspots.every((x) => x.commits >= 2 && !x.path.startsWith("bulk/")));
});

test("hidden coupling: the pair with no reference is found, the source and its test are not", () => {
  assert.equal(r.coupling.length, 1);
  const c = r.coupling[0];
  assert.deepEqual([c.a, c.b, c.shared, c.either, c.strength], ["config/rates.json", "src/price.js", 6, 6, 1]);
  assert.equal(c.lift, round((6 / 6) / (6 / 19)));
  assert.equal(c.commits.length, 6);
  assert.equal(r.couplingDropped.sourceAndTest, 2);
  // the test changed in the same six commits as both files, and appears in neither pairing
  assert.ok(!r.coupling.some((x) => [x.a, x.b].includes("tests/price.test.js")));
});
const round = (x) => Math.round(x * 100) / 100;

test("dependency shape: the cycle with the step to cut, the busy foundation, the pass-through candidate", () => {
  assert.equal(r.cycles.length, 1);
  const y = r.cycles[0];
  assert.deepEqual(y.files, ["src/a.js", "src/b.js"]);
  assert.deepEqual(y.edges.map((e) => [e.at, e.imported, e.names]), [["src/a.js:1", "src/b.js", ["b1"]], ["src/b.js:1", "src/a.js", ["a1", "a2"]]]);
  assert.equal(y.breakAt, "src/a.js:1");
  assert.deepEqual(r.foundations.map((f) => [f.path, f.fanIn, f.commits]), [["src/core.js", 3, 8]]);
  assert.deepEqual(r.passThrough.map((p) => [p.at, p.target, p.forwarded, p.exports]), [["src/shim.js:1", "src/core.js", 2, 2]]);
});

test("knowledge risk is a note on the hotspot one author wrote", () => {
  assert.deepEqual(r.knowledge.files.map((k) => [k.path, k.author, k.byAuthor, k.commits])[0], ["src/core.js", "alice", 8, 8]);
  assert.ok(!r.knowledge.files.some((k) => k.path === "src/a.js")); // one commit is not a pattern
  assert.match(r.knowledge.note, /not a defect/);
});

test("where to look first: at most seven, ordered by payoff, each with anchors and its measures", () => {
  assert.ok(r.lookFirst.length >= 3 && r.lookFirst.length <= 7);
  assert.deepEqual(r.lookFirst.map((e) => e.payoff), [...r.lookFirst.map((e) => e.payoff)].sort((a, b) => b - a));
  const [first] = r.lookFirst;
  assert.match(first.sentence, /^src\/core\.js changed in 8 of 19 commits/);
  assert.match(first.sentence, /split it/);
  assert.match(first.sentence, /add a test seam/);
  assert.deepEqual(first.measures, ["hotspot", "unstable foundation", "knowledge risk"]);
  const pair = r.lookFirst.find((e) => e.measures.includes("hidden coupling"));
  assert.deepEqual(pair.anchors, ["config/rates.json", "src/price.js"]);
  assert.match(pair.sentence, /give the coupling a name/);
  const cycle = r.lookFirst.find((e) => e.measures.includes("import cycle") && e.anchors.length === 2);
  assert.match(cycle.sentence, /break the cycle at src\/a\.js:1, which brings in only b1/);
  for (const e of r.lookFirst) assert.ok(e.anchors.length && e.measures.length && e.findings.length && !e.sentence.includes("\n"));
  // a file nobody changed never ranks, however it is built
  assert.ok(!r.lookFirst.some((e) => e.anchors.some((a) => a.startsWith("bulk/"))));
});

test("paths limit the survey to part of the repository", () => {
  const part = survey(dir, { paths: ["src/"], minFanIn: 3 });
  assert.deepEqual(part.targets, ["src/"]);
  assert.equal(part.coupling.length, 0); // rates.json is outside src/
  assert.equal(part.hotspots[0].path, "src/core.js");
  assert.equal(part.files.surveyed, 7);
  for (const o of part.evidence.observations) for (const s of o.subjects) assert.ok(s.startsWith("src/"), s);
});

test("the command: stable JSON, a readable report with its limits, and evidence a bundle accepts", () => {
  const cli = (...args) => execFileSync(process.execPath, [SCRIPT, ...args], { cwd: dir, encoding: "utf8" });
  const one = cli("--json"), two = cli("--json");
  assert.equal(one, two);
  const j = JSON.parse(one);
  assert.equal(j.tool, "survey");
  assert.match(j.revision, /^[a-f0-9]{40}$/);
  assert.equal(j.hotspots[0].path, "src/core.js");
  assert.deepEqual(JSON.parse(cli("src", "--json", "--top", "1")).targets, ["src/"]);
  const text = cli("--min-shared", "6", "--since", "5 years");
  assert.match(text, /Where to look first/);
  assert.match(text, /\[c1\] config\/rates\.json \+ src\/price\.js: together in 6 of the 6 commits/);
  assert.match(text, /cannot see: what the program does when it runs; dynamic imports, reflection/);
  assert.match(text, /A file nobody changes is not a problem/);
  assert.equal(text, toText(survey(dir, { minShared: 6, since: "5 years" })) + "\n");
  assert.throws(() => cli("--top", "0"), /--top must be a positive whole number/);
  const keys = new Set(j.evidence.subjects.map((s) => s.key));
  for (const o of j.evidence.observations) for (const s of o.subjects) assert.ok(keys.has(s));
  const b = assemble([{ file: path.join(dir, "survey.json"), text: one, base: dir }], { title: "survey", now: new Date("2026-12-01T00:00:00Z") });
  assert.ok(b.observations.some((o) => o.id === "survey.h1"));
});

test("the heading accounts for every commit read: counted, too broad, and touching only files that are not surveyed", () => {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "engineer-survey-count-")));
  try {
    run(dir, "dana", "init", "-q", "-b", "main");
    commit(dir, "dana", "start", { "src/a.js": "export const a = 1;\n", "README.md": "# one\n" });
    commit(dir, "dana", "code", { "src/a.js": "export const a = 2;\n" });
    commit(dir, "dana", "words only", { "README.md": "# two\n" });
    commit(dir, "dana", "words again", { "README.md": "# three\n" });
    const r = survey(dir, { since: "5 years" });
    assert.equal(r.window.commits, 4);
    assert.equal(r.window.counted, 2);
    assert.equal(r.window.unsurveyedOnly, 2);
    const head = toText(r).split("\n")[1];
    assert.match(head, /^2 of 4 commits counted \(2 touched only files that are not surveyed, such as documents, images and lockfiles\)/);
    assert.match(toText(r), /Line counts leave out blank lines/);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test("a Python module that a test imports by name is not reported as having no test", () => {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "engineer-survey-py-")));
  try {
    run(dir, "dana", "init", "-q", "-b", "main");
    const body = (n) => ["def read(rows):", ...Array.from({ length: 30 }, (_, i) => `${"    ".repeat(1 + (i % 5))}if rows > ${i + n}: rows -= ${i}`), "    return rows", ""].join("\n");
    commit(dir, "dana", "start", { "scripts/load/holdings_read.py": body(0), "scripts/load/orphan_read.py": body(0), "tests/test_layouts.py": "from datetime import date\nimport holdings_read as hr\n\ndef test_it():\n    assert hr.read(1) == 1\n" });
    for (let i = 1; i <= 3; i++) commit(dir, "dana", `change ${i}`, { "scripts/load/holdings_read.py": body(i), "scripts/load/orphan_read.py": body(i) });
    const r = survey(dir, { since: "5 years" });
    const spot = (p) => r.hotspots.find((h) => h.path === p);
    assert.equal(spot("scripts/load/holdings_read.py").tested, true);
    assert.equal(spot("scripts/load/orphan_read.py").tested, false);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
