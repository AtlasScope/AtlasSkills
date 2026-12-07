import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { run, makeRepo } from "./helpers.mjs";

const CLI = `const fs = require("fs");
const { total } = require("./lib/total.js");
const items = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
if (!items.length) { console.error("no items"); process.exit(3); }
console.log("Total: " + total(items));
console.log("made in " + __dirname + " at " + Date.now() + " ms");
fs.mkdirSync("out", { recursive: true });
fs.writeFileSync("out/report.txt", items.map((i) => i.name).join("\\n"));
`;
const TOTAL = `exports.total = (items) => { let t = 0; for (const i of items) t += i.price; return t; };\n`;

function project() {
  const r = makeRepo();
  r.write("cli.js", CLI);
  r.write("lib/total.js", TOTAL);
  r.write("data/two.json", JSON.stringify([{ name: "a", price: 2 }, { name: "b", price: 3 }]));
  r.write("data/none.json", "[]");
  r.write("refactor/cases.json", JSON.stringify({
    scrub: [["at \\d+ ms", "at <time>"]],
    cases: [
      { name: "two", run: "node cli.js data/two.json", files: ["out"] },
      { name: "empty", run: "node cli.js data/none.json" },
    ],
  }));
  const base = r.commit("start");
  return { ...r, base, cases: path.join(r.dir, "refactor/cases.json") };
}

test("capture records exit code, both streams and written files, and the same commit compares equal", () => {
  const p = project();
  const cap = run("golden.mjs", ["capture", p.cases]);
  assert.equal(cap.code, 0, cap.err);
  assert.match(cap.out, /Captured 2 case\(s\)/);
  assert.match(cap.out, /note: empty exits 3 on this commit/);
  const golden = JSON.parse(fs.readFileSync(path.join(p.dir, "refactor/cases.golden.json"), "utf8"));
  assert.equal(golden.commit, p.base);
  assert.equal(golden.results.two.exit, 0);
  assert.match(golden.results.two.stdout, /^Total: 5\nmade in <copy> at <time>\n$/, "the temp path and the clock are scrubbed");
  assert.equal(golden.results.empty.stderr, "no items\n");
  assert.equal(Object.keys(golden.results.two.files)[0], "out/report.txt");
  const again = run("golden.mjs", ["check", p.cases, "--rev", p.base]);
  assert.equal(again.code, 0, again.out);
  assert.match(again.out, /All 2 identical/);
  assert.ok(!fs.existsSync(path.join(p.dir, "out")), "the commands ran in a copy, not in the checkout");
});

test("a reshaping that keeps behaviour passes on the uncommitted working tree, including a new untracked file", () => {
  const p = project();
  run("golden.mjs", ["capture", p.cases]);
  p.write("lib/sum.js", "exports.sum = (xs) => xs.reduce((a, b) => a + b, 0);\n");
  p.write("lib/total.js", `const { sum } = require("./sum.js");\nexports.total = (items) => sum(items.map((i) => i.price));\n`);
  const ok = run("golden.mjs", ["check", p.cases]);
  assert.equal(ok.code, 0, ok.out + ok.err);
});

test("a change in output, exit code or a written file fails and names the case and the first differing line", () => {
  const p = project();
  run("golden.mjs", ["capture", p.cases]);
  p.write("lib/total.js", TOTAL.replace("t += i.price", "t += i.price * 2"));
  const out = run("golden.mjs", ["check", p.cases]);
  assert.equal(out.code, 1);
  assert.match(out.out, /DIFFERENT {2}two/);
  assert.match(out.out, /stdout line 1: was "Total: 5", now "Total: 10"/);
  assert.doesNotMatch(out.out, /DIFFERENT {2}empty/);

  p.write("lib/total.js", TOTAL);
  p.write("cli.js", CLI.replace("process.exit(3)", "process.exit(4)").replace('.join("\\n")', '.join(",")'));
  const both = JSON.parse(run("golden.mjs", ["check", p.cases, "--json"]).out);
  assert.equal(both.different, 2);
  assert.ok(both.rows.find((r) => r.name === "empty").diffs.some((d) => /exit: was 3, now 4/.test(d)));
  assert.ok(both.rows.find((r) => r.name === "two").diffs.some((d) => /file out\/report.txt: content differs/.test(d)));
});

test("a case added after the capture is reported, and --only captures it at the starting commit", () => {
  const p = project();
  run("golden.mjs", ["capture", p.cases]);
  const spec = JSON.parse(fs.readFileSync(p.cases, "utf8"));
  spec.cases.push({ name: "missing-file", run: "node cli.js data/nope.json" });
  fs.writeFileSync(p.cases, JSON.stringify(spec));
  const before = run("golden.mjs", ["check", p.cases]);
  assert.equal(before.code, 1);
  assert.match(before.out, /NOT CAPTURED {2}missing-file/);
  assert.equal(run("golden.mjs", ["capture", p.cases, "--rev", p.base, "--only", "missing-file"]).code, 0);
  const golden = JSON.parse(fs.readFileSync(path.join(p.dir, "refactor/cases.golden.json"), "utf8"));
  assert.deepEqual(Object.keys(golden.results).sort(), ["empty", "missing-file", "two"]);
  assert.equal(run("golden.mjs", ["check", p.cases]).code, 0);
});

test("usage errors exit 2 and a check with nothing captured exits 3", () => {
  const p = project();
  assert.equal(run("golden.mjs", ["check", p.cases]).code, 3);
  assert.equal(run("golden.mjs", ["capture"]).code, 2);
  assert.equal(run("golden.mjs", ["capture", p.cases, "--only", "nope"]).code, 2);
  p.write("refactor/bad.json", JSON.stringify({ cases: [{ name: "x", run: "true", files: ["../outside"] }] }));
  const bad = run("golden.mjs", ["capture", path.join(p.dir, "refactor/bad.json")]);
  assert.equal(bad.code, 2);
  assert.match(bad.err, /must be a path inside the repository/);
  p.write("refactor/dup.json", JSON.stringify({ cases: [{ name: "x", run: "true" }, { name: "x", run: "true" }] }));
  assert.equal(run("golden.mjs", ["capture", path.join(p.dir, "refactor/dup.json")]).code, 2);
});

test("credential-like environment variables are withheld from the commands unless --with-secrets, and never kept", () => {
  const p = project();
  p.write("env.js", `console.log("token=" + (process.env.DEMO_API_TOKEN || "none") + " plain=" + process.env.DEMO_PLAIN);\n`);
  p.write("refactor/env.json", JSON.stringify({ cases: [{ name: "env", run: "node env.js" }] }));
  p.commit("env case");
  const cases = path.join(p.dir, "refactor/env.json");
  const env = { ...process.env, GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_NOSYSTEM: "1", DEMO_API_TOKEN: "s3cret-value-123", DEMO_PLAIN: "visible" };
  const guarded = run("golden.mjs", ["capture", cases], { env });
  assert.equal(guarded.code, 0, guarded.err);
  assert.match(guarded.out, /withheld from the commands/);
  const kept = () => JSON.parse(fs.readFileSync(path.join(p.dir, "refactor/env.golden.json"), "utf8")).results.env.stdout;
  assert.equal(kept(), "token=none plain=visible\n");
  assert.equal(run("golden.mjs", ["capture", cases, "--with-secrets"], { env }).code, 0);
  assert.equal(kept(), "token=<DEMO_API_TOKEN withheld> plain=visible\n", "the value reaches the command and is taken out of what is kept");
});

test("a name is judged a credential by what it holds: AUTHORIZATION is, Git's author fields are not", async () => {
  const { looksSecret } = await import("../scripts/golden.mjs");
  for (const name of ["AUTHORIZATION", "AUTHORIZATION_HEADER", "HTTP_AUTHORIZATION", "GITHUB_TOKEN", "DATABASE_URL", "NPM_AUTH_TOKEN", "API_KEY"]) assert.equal(looksSecret(name), true, name);
  for (const name of ["GIT_AUTHOR_NAME", "GIT_COMMITTER_EMAIL", "SSH_AUTH_SOCK", "PATH", "HOME", "NODE_ENV"]) assert.equal(looksSecret(name), false, name);
});

test("a file deleted from the working tree, staged or not, is gone from the copy the commands run in", () => {
  const p = project();
  run("golden.mjs", ["capture", p.cases]);
  p.git("rm", "-q", "lib/total.js");
  const staged = run("golden.mjs", ["check", p.cases]);
  assert.equal(staged.code, 1, staged.out);
  assert.match(staged.out, /DIFFERENT {2}two/);
  p.git("reset", "-q", "--hard");
  fs.rmSync(path.join(p.dir, "lib/total.js"));
  assert.equal(run("golden.mjs", ["check", p.cases]).code, 1);
});

test("output that is not text is compared by its bytes", () => {
  const p = project();
  p.write("bin.js", "process.stdout.write(Buffer.from([0x80]));\n");
  p.write("refactor/bin.json", JSON.stringify({ cases: [{ name: "bin", run: "node bin.js" }] }));
  p.commit("binary case");
  const cases = path.join(p.dir, "refactor/bin.json");
  assert.equal(run("golden.mjs", ["capture", cases]).code, 0);
  assert.equal(run("golden.mjs", ["check", cases]).code, 0);
  p.write("bin.js", "process.stdout.write(Buffer.from([0x81]));\n");
  assert.equal(run("golden.mjs", ["check", cases]).code, 1, "0x80 and 0x81 both decode to the same replacement character");
});

test("a failing setup command's output is redacted like a case's", () => {
  const p = project();
  p.write("leak.js", `console.error("token " + process.env.DEMO_API_TOKEN); process.exit(1);\n`);
  p.write("refactor/setup.json", JSON.stringify({ setup: "node leak.js", cases: [{ name: "x", run: "true" }] }));
  p.commit("setup case");
  const env = { ...process.env, GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_NOSYSTEM: "1", DEMO_API_TOKEN: "s3cret-value-123" };
  const out = run("golden.mjs", ["capture", path.join(p.dir, "refactor/setup.json"), "--with-secrets"], { env });
  assert.equal(out.code, 2);
  assert.match(out.err, /token <DEMO_API_TOKEN withheld>/);
  assert.ok(!out.err.includes("s3cret-value-123"));
});

test("a captured case that leaves the cases file fails a full check and is named", () => {
  const p = project();
  run("golden.mjs", ["capture", p.cases]);
  const spec = JSON.parse(fs.readFileSync(p.cases, "utf8"));
  spec.cases = spec.cases.filter((c) => c.name !== "empty");
  fs.writeFileSync(p.cases, JSON.stringify(spec));
  const out = run("golden.mjs", ["check", p.cases]);
  assert.equal(out.code, 1);
  assert.match(out.out, /NO LONGER RUN {2}empty/);
  assert.equal(run("golden.mjs", ["check", p.cases, "--only", "two"]).code, 0, "checking one case by name is not a full check");
});

test("long output is cleaned before it is hashed, so the same code in a different copy compares equal", () => {
  const p = project();
  p.write("big.js", `const line = "made in " + __dirname + " at " + Date.now() + " ms\\n";\nprocess.stdout.write(line.repeat(200000));\n`);
  p.write("refactor/big.json", JSON.stringify({ scrub: [["at \\d+ ms", "at <time>"]], cases: [{ name: "big", run: "node big.js" }] }));
  p.commit("big case");
  const cases = path.join(p.dir, "refactor/big.json");
  assert.equal(run("golden.mjs", ["capture", cases]).code, 0);
  const kept = JSON.parse(fs.readFileSync(path.join(p.dir, "refactor/big.golden.json"), "utf8")).results.big.stdout;
  assert.equal(typeof kept.sha256, "string", "over the limit, so kept as a digest");
  const again = run("golden.mjs", ["check", cases]);
  assert.equal(again.code, 0, again.out);
  p.write("refactor/link.json", JSON.stringify({ link: ["../elsewhere"], cases: [{ name: "x", run: "true" }] }));
  assert.equal(run("golden.mjs", ["capture", path.join(p.dir, "refactor/link.json")]).code, 2);
});
