// golden.mjs against throwaway Git repositories. Nothing here touches a real project.
import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { AUTHOR, ENV as GIT_ENV, script, tempDir as makeTemp } from "./helpers.mjs";

const SCRIPT = script("golden.mjs");
const ENV = { ...GIT_ENV, ...AUTHOR };
const POSIX = process.platform !== "win32";

const tempDir = (t) => {
  const dir = makeTemp("golden-test-");
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
};

const CLI = `const fs = require("fs");
const { total } = require("./lib/total.js");
const items = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
if (!items.length) { console.error("no items"); process.exit(3); }
console.log("Total: " + total(items));
console.log("made in " + __dirname + " at " + Date.now() + " ms");
fs.mkdirSync("out", { recursive: true });
fs.writeFileSync("out/report.txt", items.map((i) => i.name).join("\\n"));
`;
const TOTAL = "exports.total = (items) => { let t = 0; for (const i of items) t += i.price; return t; };\n";
const CASES = {
  scrub: [["at \\d+ ms", "at <time>"]],
  cases: [
    { name: "two", run: "node cli.js data/two.json", files: ["out"] },
    { name: "empty", run: "node cli.js data/none.json" },
  ],
};

/** A small repository with a CLI, committed, and a cases file kept outside it unless asked. */
function project(t, { cases = CASES } = {}) {
  const dir = tempDir(t);
  const root = path.join(dir, "repo");
  fs.mkdirSync(root);
  const git = (...args) => {
    const r = spawnSync("git", args, { cwd: root, encoding: "utf8", env: ENV });
    assert.equal(r.status, 0, `git ${args.join(" ")}: ${r.stderr}`);
    return r.stdout.trim();
  };
  const write = (file, text) => {
    fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    fs.writeFileSync(path.join(root, file), text);
  };
  const commit = (message = "change") => {
    git("add", "-A");
    git("commit", "-qm", message);
    return git("rev-parse", "HEAD");
  };
  git("init", "-q", "-b", "main");
  write("cli.js", CLI);
  write("lib/total.js", TOTAL);
  write("data/two.json", JSON.stringify([{ name: "a", price: 2 }, { name: "b", price: 3 }]));
  write("data/none.json", "[]");
  write(".gitignore", "node_modules/\n");
  const base = commit("start");
  const casesFile = path.join(dir, "cases.json");
  const setCases = (spec, file = casesFile) => { fs.writeFileSync(file, JSON.stringify(spec)); return file; };
  setCases(cases);
  const golden = (args, opts = {}) => {
    const r = spawnSync(process.execPath, [SCRIPT, ...args], { cwd: root, encoding: "utf8", env: ENV, ...opts });
    return { code: r.status, out: r.stdout, err: r.stderr };
  };
  const baseline = (file = casesFile) => JSON.parse(fs.readFileSync(file.replace(/\.json$/, ".golden.json"), "utf8"));
  return { dir, root, base, git, write, commit, casesFile, setCases, golden, baseline };
}

const ok = (r) => { assert.equal(r.code, 0, r.out + r.err); return r; };

// ---------------------------------------------------------------------------------------------------------------
// The core contract

test("capture records exit, streams and files at the starting commit, and the same commit compares the same", (t) => {
  const p = project(t);
  const cap = ok(p.golden(["capture", p.casesFile, "--rev", p.base]));
  assert.match(cap.out, /Captured 2 case\(s\)/);
  assert.match(cap.out, /note: empty exits 3 at this commit: no items/);
  const g = p.baseline();
  assert.equal(g.commit, p.base);
  assert.equal(g.cases.two.exit, 0);
  assert.equal(g.cases.two.stdout, "Total: 5\nmade in <copy> at <time>\n", "the copy's path and clock are scrubbed");
  assert.equal(g.cases.empty.stderr, "no items\n");
  assert.deepEqual(Object.keys(g.cases.two.files), ["out", "out/report.txt"]);
  const again = ok(p.golden(["check", p.casesFile, "--rev", p.base]));
  assert.match(again.out, /All 2 the same/);
  assert.match(again.out, /baseline commit itself/);
  assert.ok(!fs.existsSync(path.join(p.root, "out")), "the commands ran in a copy, not in the checkout");
});

test("a behaviour-preserving edit passes on the uncommitted working tree, including a new untracked file", (t) => {
  const p = project(t);
  ok(p.golden(["capture", p.casesFile, "--rev", p.base]));
  p.write("lib/sum.js", "exports.sum = (xs) => xs.reduce((a, b) => a + b, 0);\n");
  p.write("lib/total.js",
    'const { sum } = require("./sum.js");\nexports.total = (items) => sum(items.map((i) => i.price));\n');
  const r = ok(p.golden(["check", p.casesFile]));
  assert.match(r.out, /working tree at \w+ with uncommitted changes/);
});

test("a change in output, exit code or a written file fails, naming the case and the first differing line", (t) => {
  const p = project(t);
  ok(p.golden(["capture", p.casesFile, "--rev", p.base]));
  p.write("lib/total.js", TOTAL.replace("t += i.price", "t += i.price * 2"));
  const r = p.golden(["check", p.casesFile]);
  assert.equal(r.code, 1);
  assert.match(r.out, /DIFFERENT {2}two\n {6}stdout line 1: was "Total: 5", now "Total: 10"/);
  assert.doesNotMatch(r.out, /DIFFERENT {2}empty/);

  p.write("lib/total.js", TOTAL);
  p.write("cli.js", CLI.replace("process.exit(3)", "process.exit(4)").replace('.join("\\n")', '.join(",")'));
  const json = JSON.parse(p.golden(["check", p.casesFile, "--json"]).out);
  assert.equal(json.different, 2);
  const diffsOf = (name) => json.rows.find((r) => r.name === name).diffs;
  assert.ok(diffsOf("empty").includes("exit: was 3, now 4"));
  assert.ok(diffsOf("two").includes("file out/report.txt: differs"));
});

test("a file written only by the code is compared independently of stdout", (t) => {
  const p = project(t, { cases: { cases: [{ name: "w", run: "node w.js", files: ["result"] }] } });
  p.write("w.js", 'require("fs").writeFileSync("result", "old");\n');
  const base = p.commit();
  ok(p.golden(["capture", p.casesFile, "--rev", base]));
  p.write("w.js", 'require("fs").writeFileSync("result", "new");\n');
  const r = p.golden(["check", p.casesFile]);
  assert.equal(r.code, 1);
  assert.match(r.out, /file result: differs/);
});

test("an ordinary nonzero exit is behaviour; a timeout, a missing command or a failing setup is no baseline", (t) => {
  const p = project(t);
  for (const spec of [
    { cases: [{ name: "slow", run: 'node -e "setTimeout(() => {}, 5000)"', timeout: 1 }] },
    { cases: [{ name: "missing", run: "golden-test-command-that-does-not-exist" }] },
    { setup: 'node -e "process.exit(1)"', cases: [{ name: "x", run: "node --version" }] },
  ]) {
    const file = p.setCases(spec, path.join(p.dir, "bad.json"));
    const r = p.golden(["capture", file, "--rev", p.base]);
    assert.equal(r.code, 2, JSON.stringify(spec));
    assert.match(r.err, /no valid comparison/);
    assert.ok(!fs.existsSync(path.join(p.dir, "bad.golden.json")));
  }
});

// ---------------------------------------------------------------------------------------------------------------
// The baseline cannot change quietly

test("the first capture needs --rev, so a baseline is never taken from refactored code by default", (t) => {
  const p = project(t);
  const r = p.golden(["capture", p.casesFile]);
  assert.equal(r.code, 2);
  assert.match(r.err, /--rev/);
});

test("a baseline is never overwritten; --only adds an uncaptured case at the baseline's own commit", (t) => {
  const p = project(t);
  ok(p.golden(["capture", p.casesFile, "--rev", p.base]));
  const before = fs.readFileSync(p.casesFile.replace(".json", ".golden.json"), "utf8");
  assert.equal(p.golden(["capture", p.casesFile, "--rev", p.base]).code, 2);
  assert.equal(p.golden(["capture", p.casesFile, "--only", "two"]).code, 2);

  p.write("lib/total.js", TOTAL.replace("t += i.price", "t += i.price * 2"));
  const later = p.commit("later");
  p.setCases({ ...CASES, cases: [...CASES.cases, { name: "nope", run: "node cli.js data/nope.json" }] });
  const unchecked = p.golden(["check", p.casesFile]);
  assert.equal(unchecked.code, 2);
  assert.match(unchecked.err, /nope was never captured/);
  assert.equal(p.golden(["capture", p.casesFile, "--only", "nope", "--rev", later]).code, 2, "cannot mix commits");
  ok(p.golden(["capture", p.casesFile, "--only", "nope"]));
  const g = p.baseline();
  assert.deepEqual(Object.keys(g.cases).sort(), ["empty", "nope", "two"]);
  assert.equal(g.commit, p.base);
  assert.equal(JSON.stringify(g.cases.two), JSON.stringify(JSON.parse(before).cases.two), "existing cases untouched");
});

test("a changed definition, setup or scrub, or a dropped case, is no valid comparison and is named", (t) => {
  const p = project(t);
  ok(p.golden(["capture", p.casesFile, "--rev", p.base]));
  p.setCases({ ...CASES, cases: [{ ...CASES.cases[0], run: "node cli.js data/none.json" }, CASES.cases[1]] });
  assert.match(p.golden(["check", p.casesFile]).err, /two was changed since it was captured/);
  p.setCases({ ...CASES, scrub: [] });
  assert.match(p.golden(["check", p.casesFile]).err, /setup, copy or scrub changed/);
  p.setCases({ ...CASES, cases: [CASES.cases[0]] });
  const dropped = p.golden(["check", p.casesFile]);
  assert.equal(dropped.code, 2);
  assert.match(dropped.err, /empty was captured but is gone from the cases file/);
  ok(p.golden(["check", p.casesFile, "--only", "two"]), "checking one case by name is not a full check");
});

test("case names shaped like object internals are kept and compared", (t) => {
  const run = "node cli.js data/two.json";
  const cases = [{ name: "__proto__", run }, { name: "constructor", run }];
  const p = project(t, { cases: { scrub: CASES.scrub, cases } });
  ok(p.golden(["capture", p.casesFile, "--rev", p.base]));
  assert.deepEqual(Object.keys(p.baseline().cases).sort(), ["__proto__", "constructor"]);
  p.write("lib/total.js", TOTAL.replace("t += i.price", "t += i.price * 2"));
  const json = JSON.parse(p.golden(["check", p.casesFile, "--json"]).out);
  assert.equal(json.cases, 2);
  assert.equal(json.different, 2);
});

test("a malformed or legacy baseline, and malformed cases, fail closed", (t) => {
  const p = project(t);
  assert.equal(p.golden(["check", p.casesFile]).code, 3, "nothing captured yet");
  fs.writeFileSync(p.casesFile.replace(".json", ".golden.json"), JSON.stringify({ commit: p.base, results: {} }));
  assert.match(p.golden(["check", p.casesFile]).err, /not a baseline this version reads/);
  for (const bad of [
    { cases: [] },
    { cases: [{ name: "x", run: "true", files: ["../outside"] }] },
    { cases: [{ name: "x", run: "true", files: [".git/config"] }] },
    { cases: [{ name: "x", run: "true" }, { name: "x", run: "true" }] },
    { link: ["node_modules"], cases: [{ name: "x", run: "true" }] },
    { cases: [{ name: "x", run: "true", env: { TMPDIR: "/" } }] },
  ]) {
    const r = p.golden(["capture", p.setCases(bad, path.join(p.dir, "bad.json")), "--rev", p.base]);
    assert.equal(r.code, 2, JSON.stringify(bad));
  }
});

test("a case that does not repeat on the same commit is refused at capture, with the difference shown", (t) => {
  const p = project(t, { cases: { cases: [{ name: "random", run: 'node -e "console.log(Math.random())"' }] } });
  const r = p.golden(["capture", p.casesFile, "--rev", p.base]);
  assert.equal(r.code, 2);
  assert.match(r.err, /random is not repeatable[\s\S]*stdout line 1: was/);
  assert.ok(!fs.existsSync(p.casesFile.replace(".json", ".golden.json")));
});

// ---------------------------------------------------------------------------------------------------------------
// Which code is tested

test("a file deleted from the working tree, staged or not, is gone from the copy", (t) => {
  const p = project(t);
  ok(p.golden(["capture", p.casesFile, "--rev", p.base]));
  p.git("rm", "-q", "lib/total.js");
  const staged = p.golden(["check", p.casesFile]);
  assert.equal(staged.code, 1);
  assert.match(staged.out, /DIFFERENT {2}two/);
  p.git("reset", "-q", "--hard");
  fs.rmSync(path.join(p.root, "lib/total.js"));
  assert.equal(p.golden(["check", p.casesFile]).code, 1);
});

test("the checkout tested is the one the command runs in, wherever the cases file is kept", (t) => {
  const p = project(t);
  ok(p.golden(["capture", p.casesFile, "--rev", p.base]));
  const worktree = path.join(p.dir, "unit");
  p.git("worktree", "add", "-q", "-b", "unit/total", worktree);
  fs.writeFileSync(path.join(worktree, "lib/total.js"), TOTAL.replace("t += i.price", "t += i.price * 2"));
  ok(p.golden(["check", p.casesFile]), "the main checkout is unchanged");
  const inWorktree = p.golden(["check", p.casesFile], { cwd: worktree });
  assert.equal(inWorktree.code, 1);
  assert.match(inWorktree.out, new RegExp(`of ${worktree}`), "the report names the checkout it tested");
  assert.equal(p.golden(["check", p.casesFile, "--root", worktree], { cwd: p.dir }).code, 1);

  // A worktree on a commit no branch reaches.
  p.git("-C", worktree, "commit", "-qam", "unit change");
  p.git("-C", worktree, "checkout", "-q", "--detach");
  p.git("branch", "-D", "unit/total");
  const head = p.git("-C", worktree, "rev-parse", "HEAD");
  assert.equal(p.golden(["check", p.casesFile, "--rev", head], { cwd: worktree }).code, 1);
});

test("a checkout reached through a symlinked path works the same", { skip: !POSIX }, (t) => {
  const p = project(t);
  const link = path.join(tempDir(t), "repo-link");
  fs.symlinkSync(p.root, link, "dir");
  ok(p.golden(["capture", p.casesFile, "--rev", p.base, "--root", link]));
  ok(p.golden(["check", p.casesFile, "--root", link], { cwd: link }));
});

test("Git variables inherited from a hook cannot point the instrument at another repository", (t) => {
  const p = project(t);
  const other = project(t);
  ok(p.golden(["capture", p.casesFile, "--rev", p.base]));
  other.write("lib/total.js", TOTAL.replace("t += i.price", "t += i.price * 2"));
  other.commit();
  const env = { ...ENV, GIT_DIR: path.join(other.root, ".git"), GIT_WORK_TREE: other.root };
  ok(p.golden(["check", p.casesFile], { env }));
});

test("submodules are refused at a commit and in the working tree, not left empty", (t) => {
  const sub = project(t);
  const p = project(t);
  p.git("-c", "protocol.file.allow=always", "submodule", "add", "-q", sub.root, "sub");
  const withSub = p.commit("submodule");
  const r = p.golden(["capture", p.casesFile, "--rev", withSub]);
  assert.equal(r.code, 2);
  assert.match(r.err, /Submodules are not supported: sub/);
});

test("Git filters are named, because a commit and the working tree hold different forms", { skip: !POSIX }, (t) => {
  const p = project(t, { cases: { cases: [{ name: "read", run: "cat data.txt" }] } });
  p.git("config", "filter.up.smudge", "tr a-z A-Z");
  p.git("config", "filter.up.clean", "tr A-Z a-z");
  p.write(".gitattributes", "data.txt filter=up\n");
  p.write("data.txt", "hello\n");
  const base = p.commit("filtered");
  const r = ok(p.golden(["capture", p.casesFile, "--rev", base]));
  assert.match(r.out, /Git filter up/);
});

// ---------------------------------------------------------------------------------------------------------------
// Isolation

test("cases start from the same state: one case's writes are not seen by the next", (t) => {
  const p = project(t, {
    cases: {
      cases: [
        {
          name: "write",
          run: "node -e \"const fs=require('fs');fs.writeFileSync('state','yes');fs.writeFileSync('cli.js','changed');"
            + "fs.rmSync('data',{recursive:true});fs.mkdirSync('new/deep',{recursive:true})\"",
        },
        {
          name: "read",
          run: "node -e \"const fs=require('fs');console.log(fs.existsSync('state'), fs.existsSync('new'), "
            + "fs.readFileSync('cli.js','utf8').length, fs.readdirSync('data').length)\"",
        },
      ],
    },
  });
  ok(p.golden(["capture", p.casesFile, "--rev", p.base]));
  assert.equal(p.baseline().cases.read.stdout, `false false ${CLI.length} 2\n`);
  ok(p.golden(["check", p.casesFile]));
});

test("setup runs once per run, at the path the cases run in, and cannot touch the checkout", (t) => {
  const setup = "node -e \"const fs=require('fs');fs.mkdirSync('node_modules');"
    + "fs.writeFileSync('node_modules/built-at', process.cwd());fs.appendFileSync('setup-runs', 'x')\"";
  const p = project(t, {
    cases: {
      setup,
      cases: [1, 2, 3].map((i) => ({
        name: `case${i}`,
        run: "node -e \"const fs=require('fs');console.log(fs.readFileSync('setup-runs','utf8'), "
          + "fs.readFileSync('node_modules/built-at','utf8')===process.cwd())\"",
      })),
    },
  });
  fs.mkdirSync(path.join(p.root, "node_modules"));
  fs.writeFileSync(path.join(p.root, "node_modules/built-at"), "original");
  ok(p.golden(["capture", p.casesFile, "--rev", p.base]));
  for (const c of ["case1", "case2", "case3"]) assert.equal(p.baseline().cases[c].stdout, "x true\n");
  ok(p.golden(["check", p.casesFile]));
  assert.equal(fs.readFileSync(path.join(p.root, "node_modules/built-at"), "utf8"), "original");
});

test("copy brings an ignored folder into each run privately, and a case cannot write back", (t) => {
  const p = project(t, {
    cases: {
      copy: ["node_modules"],
      cases: [{
        name: "dep",
        run: "node -e \"console.log(require('dep'));require('fs').writeFileSync('node_modules/dep/index.js','x')\"",
      }],
    },
  });
  p.write("node_modules/dep/index.js", 'module.exports = "dependency";\n');
  ok(p.golden(["capture", p.casesFile, "--rev", p.base]));
  assert.equal(p.baseline().cases.dep.stdout, "dependency\n");
  const original = fs.readFileSync(path.join(p.root, "node_modules/dep/index.js"), "utf8");
  assert.equal(original, 'module.exports = "dependency";\n');
  // A tracked folder would bring today's code under the starting commit, and every comparison would pass.
  for (const tracked of ["lib", "."]) {
    const file = p.setCases({ copy: [tracked], cases: [{ name: "x", run: "true" }] }, path.join(p.dir, "tracked.json"));
    const refused = p.golden(["capture", file, "--rev", p.base]);
    assert.equal(refused.code, 2, tracked);
    assert.match(refused.err, /Git tracks|not the whole repository/);
  }
  p.setCases({ copy: ["vendor-missing"], cases: [{ name: "x", run: "true" }] }, path.join(p.dir, "missing.json"));
  const r = p.golden(["capture", path.join(p.dir, "missing.json"), "--rev", p.base]);
  assert.equal(r.code, 2);
  assert.match(r.err, /vendor-missing does not exist/);
});

test("a timed-out case and its children are stopped, as are processes a case leaves", { skip: !POSIX }, (t) => {
  const p = project(t);
  const marker = path.join(p.dir, "still-running");
  // The background child would write the marker two seconds after the case ended, if it were still alive.
  const late = `node -e "setTimeout(() => require('fs').writeFileSync('${marker}', 'alive'), 2000)"`;
  p.setCases({ cases: [{ name: "bg", run: `(${late} &) ; echo started` }] });
  const r = ok(p.golden(["capture", p.casesFile, "--rev", p.base]));
  assert.match(r.out, /bg left processes running; they were stopped/);
  p.setCases({ cases: [{ name: "slow", run: `${late} & node -e "setTimeout(() => {}, 9000)"`, timeout: 1 }] },
    path.join(p.dir, "slow.json"));
  const started = Date.now();
  assert.equal(p.golden(["capture", path.join(p.dir, "slow.json"), "--rev", p.base]).code, 2);
  assert.ok(Date.now() - started < 8000, "the timeout ended the run");
  spawnSync(process.execPath, ["-e", "setTimeout(() => {}, 3000)"]);
  assert.ok(!fs.existsSync(marker), "no process outlived its case");
});

// ---------------------------------------------------------------------------------------------------------------
// What is recorded

test("the environment holds no inherited credentials, and a case cannot set one", async (t) => {
  const p = project(t, {
    cases: {
      cases: [{ name: "env", run: 'node -e "console.log(process.env.DEMO_API_TOKEN, process.env.AUTHORIZATION)"' }],
    },
  });
  const env = { ...ENV, DEMO_API_TOKEN: "s3cret-value-123", AUTHORIZATION: "Bearer s3cret-value-456" };
  ok(p.golden(["capture", p.casesFile, "--rev", p.base], { env }));
  assert.equal(p.baseline().cases.env.stdout, "undefined undefined\n");
  const { looksSecret } = await import("../scripts/golden.mjs");
  const credentials = ["AUTHORIZATION", "HTTP_AUTHORIZATION", "GITHUB_TOKEN", "DATABASE_URL", "NPM_AUTH_TOKEN",
    "API_KEY"];
  for (const name of credentials) {
    assert.equal(looksSecret(name), true, name);
  }
  p.setCases({ cases: [{ name: "x", run: "true", env: { GITHUB_TOKEN: "x" } }] }, path.join(p.dir, "secret.json"));
  assert.match(p.golden(["capture", path.join(p.dir, "secret.json"), "--rev", p.base]).err, /looks like a credential/);
});

test("a failing setup shows its last lines, with no inherited credential in them", (t) => {
  const p = project(t, {
    cases: {
      setup: 'node -e "console.error(\'token=\' + process.env.DEMO_API_TOKEN); process.exit(1)"',
      cases: CASES.cases,
    },
  });
  const env = { ...ENV, DEMO_API_TOKEN: "s3cret-value-123" };
  const r = p.golden(["capture", p.casesFile, "--rev", p.base], { env });
  assert.equal(r.code, 2);
  assert.match(r.err, /Setup exited 1; no valid comparison[\s\S]*token=undefined/);
  assert.ok(!r.err.includes("s3cret-value-123"));
});

test("output that is not text is compared by its bytes", (t) => {
  const p = project(t, { cases: { cases: [{ name: "bin", run: "node bin.js" }] } });
  p.write("bin.js", "process.stdout.write(Buffer.from([0x80]));\n");
  const base = p.commit();
  ok(p.golden(["capture", p.casesFile, "--rev", base]));
  assert.equal(p.baseline().cases.bin.stdout.binary, true);
  p.write("bin.js", "process.stdout.write(Buffer.from([0x81]));\n");
  assert.equal(p.golden(["check", p.casesFile]).code, 1, "0x80 and 0x81 decode to the same replacement character");
});

test("long output is cleaned before it is hashed, and the temp and home paths are scrubbed too", (t) => {
  const p = project(t, {
    cases: {
      cases: [
        { name: "big", run: "node big.js" },
        { name: "paths", run: 'node -e "const os=require(\'os\');console.log(os.tmpdir(), os.homedir())"' },
      ],
    },
  });
  p.write("big.js", 'process.stdout.write(("made in " + __dirname + "\\n").repeat(400000));\n');
  const base = p.commit();
  ok(p.golden(["capture", p.casesFile, "--rev", base]));
  const g = p.baseline();
  assert.equal(typeof g.cases.big.stdout.sha256, "string", "over 4 MB, so kept as a digest");
  assert.equal(g.cases.paths.stdout, "<run>/tmp <home>\n");
  ok(p.golden(["check", p.casesFile]));
});

test("paths and symlinks that leave the repository are refused", { skip: !POSIX }, (t) => {
  const p = project(t);
  fs.symlinkSync(p.dir, path.join(p.root, "escape"));
  const base = p.commit("escape");
  const r = p.golden(["capture", p.casesFile, "--rev", base]);
  assert.equal(r.code, 2);
  assert.match(r.err, /escape points outside the repository/);
  p.git("rm", "-q", "escape");
  const clean = p.commit("no escape");
  p.setCases({ cases: [{ name: "out", run: `ln -s ${p.dir} link`, files: ["link/x"] }] });
  assert.match(p.golden(["capture", p.casesFile, "--rev", clean]).err, /symlinked folder/);
});

test("an untracked cases file and its baseline inside the checkout are not part of the code compared", (t) => {
  const p = project(t);
  const inside = p.setCases({ cases: [{ name: "list", run: "ls" }] }, path.join(p.root, "cases.json"));
  ok(p.golden(["capture", inside, "--rev", p.base]));
  const r = ok(p.golden(["check", inside]));
  assert.match(r.out, /baseline commit itself, with no changes/);
});

test("a cases file inside the checkout, named through a symlinked path, is still left out", { skip: !POSIX }, (t) => {
  const p = project(t);
  p.setCases({ cases: [{ name: "list", run: "ls" }] }, path.join(p.root, "cases.json"));
  const link = path.join(p.dir, "repo-link");
  fs.symlinkSync(p.root, link, "dir");
  ok(p.golden(["capture", path.join(link, "cases.json"), "--rev", p.base]));
  const r = ok(p.golden(["check", path.join(link, "cases.json")]));
  assert.match(r.out, /baseline commit itself, with no changes/);
});

test("line-ending conversion set for the checkout applies to the copy of a commit too", (t) => {
  const p = project(t, { cases: { cases: [{ name: "bytes", run: "node -e \"console.log(require('fs').readFileSync('text.txt').length)\"" }] } });
  p.git("config", "core.autocrlf", "true");
  p.write("text.txt", "one\ntwo\n");
  const base = p.commit("text");
  fs.rmSync(path.join(p.root, "text.txt"));
  p.git("checkout", "--", "text.txt");
  assert.equal(fs.readFileSync(path.join(p.root, "text.txt"), "utf8"), "one\r\ntwo\r\n", "the working tree holds CRLF");
  ok(p.golden(["capture", p.casesFile, "--rev", base]));
  assert.equal(p.baseline().cases.bytes.stdout, "10\n");
  ok(p.golden(["check", p.casesFile]));
});

test("cases see the real home, location variables and PATH, a private temp folder, and no credentials", (t) => {
  const show = "node -e \"const e=process.env,fs=require('fs');"
    + "console.log(e.HOME===require('os').homedir(), e.HOME===process.argv[1], e.FOO_HOME, e.GOPATH, !!e.PATH, "
    + "e.DEMO_API_TOKEN, e.GIT_DIR, fs.readdirSync(e.TMPDIR).length);fs.writeFileSync(e.TMPDIR+'/left','x')\"";
  const p = project(t, {
    cases: { cases: [1, 2].map((i) => ({ name: `env${i}`, run: `${show} ${os.homedir()}` })) },
  });
  const env = { ...ENV, FOO_HOME: "/opt/foo", GOPATH: "/opt/go", DEMO_API_TOKEN: "s3cret-value-123" };
  ok(p.golden(["capture", p.casesFile, "--rev", p.base], { env }));
  const kept = fs.readFileSync(p.casesFile.replace(".json", ".golden.json"), "utf8");
  for (const name of ["env1", "env2"]) {
    assert.equal(p.baseline().cases[name].stdout, "true true /opt/foo /opt/go true undefined undefined 0\n");
  }
  assert.ok(!kept.includes("s3cret-value-123"), "no secret in the baseline file");
  assert.ok(!kept.includes(os.homedir()), "the home folder is written <home>");
});
