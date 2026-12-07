#!/usr/bin/env node
// Did the code's observable output change? Captures what a set of commands produces at one commit, keeps it in a
// file beside the cases, and later runs the same commands on other code and compares, byte for byte.
//
//   node golden.mjs capture <cases.json> [--rev <commit>] [--only <name>] [--with-secrets]
//   node golden.mjs check   <cases.json> [--rev <commit>] [--only <name>] [--with-secrets] [--json]
//
// The cases file is JSON the refactor writes and keeps with its record:
//   { "link":  ["node_modules"],            folders shared from the checkout into each throwaway copy (installed dependencies)
//     "setup": "npm run build",             optional, run once in each copy before the cases
//     "scrub": [["\\d+ ms", "<time>"]],     optional, regular expressions replaced in output before comparing
//     "cases": [ { "name": "report",        unique
//                  "run": "node cli.js report data/sample.csv",
//                  "cwd": "",               optional, relative to the repository root
//                  "stdin": "",             optional text fed to the command
//                  "env": { "LANG": "C" },  optional extra environment
//                  "files": ["out"],        optional files or folders the command writes, compared by content hash
//                  "timeout": 120 } ] }     optional seconds, default 120
//
// `capture` runs every case in a throwaway clone at --rev (default HEAD) and writes <cases>.golden.json next to the
// cases file: exit code, stdout, stderr and a hash of each listed file. `check` runs them on the working tree as it
// is now (tracked files plus untracked ones Git does not ignore), or on --rev, and exits 1 if anything differs,
// naming the case, the stream and the first differing line. A captured case that has since left the cases file also
// fails the check. Exit 2 is a usage error; 3 means nothing was captured yet.
//
// Each run happens in a clone under the system temp folder, so the commands cannot alter the checkout. The clone's
// path is replaced by <copy> in output, and TZ is UTC and NO_COLOR is set so runs compare. Environment variables
// whose names look like credentials (tokens, keys, passwords, database addresses) are withheld from the commands,
// so a case cannot reach a live database or service by accident; --with-secrets passes them, and their values are
// then taken out of what is kept. Limits. The commands run with the caller's own permissions and network: read a
// cases file before running one you did not write. Output
// that depends on the clock, random numbers, hash order or the machine must be pinned by the command or scrubbed,
// or the first capture is not repeatable: run `check --rev <same commit>` once to see that it is. A stream over
// 4 MB is kept as a hash. Only what the cases exercise is covered; a behaviour no case reaches is not protected.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { UsageError, parseArgs, repoRoot, revParse, git, invokedDirectly } from "./lib/repo.mjs";

const SPEC = { root: "string", rev: "string", only: "string", json: "boolean", help: "boolean", "with-secrets": "boolean" };
const USAGE = "Usage: golden.mjs capture|check <cases.json> [--root <checkout>] [--rev <commit>] [--only <name>] [--with-secrets] [--json]";
// The same rule Engineer's instruments use, kept here so this skill stands alone.
const SECRET_NAME = /(TOKEN|SECRET|PASSWORD|PASSWD|CREDENTIAL|PRIVATE|API_?KEY|_KEY$|^KEY$|AUTH|DATABASE_URL|_DSN$|CONNECTION_STRING|WEBHOOK|EDGE_CONFIG|COOKIE)/i;
// Git's author and committer names are not credentials; AUTHORIZATION and its like are.
export const looksSecret = (name) => SECRET_NAME.test(name) && name !== "SSH_AUTH_SOCK" && !/^GIT_(AUTHOR|COMMITTER)_/.test(name);
const KEEP = 4 * 1024 * 1024;
const sha = (buf) => createHash("sha256").update(buf).digest("hex");

function readCases(file) {
  let spec;
  try { spec = JSON.parse(fs.readFileSync(file, "utf8")); } catch (error) { throw new UsageError(`Could not read ${file}: ${error.message}`); }
  if (!Array.isArray(spec.cases) || !spec.cases.length) throw new UsageError(`${file} has no "cases" list.`);
  const names = new Set();
  for (const c of spec.cases) {
    if (!c.name || typeof c.run !== "string" || !c.run.trim()) throw new UsageError(`Every case needs a "name" and a "run" command.`);
    if (names.has(c.name)) throw new UsageError(`Two cases are named ${c.name}.`);
    names.add(c.name);
    for (const rel of [c.cwd || "", ...(c.files || [])]) if (path.isAbsolute(rel) || rel.split(/[\\/]/).includes("..")) throw new UsageError(`Case ${c.name}: "${rel}" must be a path inside the repository.`);
  }
  for (const rel of spec.link || []) if (typeof rel !== "string" || path.isAbsolute(rel) || rel.split(/[\\/]/).includes("..")) throw new UsageError(`"link" entry ${JSON.stringify(rel)} must be a path inside the repository.`);
  for (const pair of spec.scrub || []) { try { new RegExp(pair[0]); } catch { throw new UsageError(`Scrub pattern ${JSON.stringify(pair[0])} is not a valid regular expression.`); } }
  return spec;
}

// A throwaway clone holding either a commit or the working tree as it is now. The source checkout is only read.
function makeCopy(root, rev, link) {
  const head = revParse(root, rev || "HEAD");
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "refactor-golden-"));
  const copy = path.join(dir, "copy");
  try { fillCopy(root, copy, head, rev, link); }
  catch (error) { fs.rmSync(dir, { recursive: true, force: true }); throw error; }
  return { dir, copy, head };
}

function fillCopy(root, copy, head, rev, link) {
  git(root, ["clone", "--quiet", "--shared", "--no-checkout", root, copy]);
  git(copy, ["checkout", "--quiet", "--detach", head]);
  if (!rev) {
    // Whatever the commit holds that the working tree no longer does, deleted or renamed, staged or not, leaves the copy too.
    for (const f of git(copy, ["ls-files", "-z"]).split("\0").filter(Boolean)) {
      let stat = null;
      try { stat = fs.lstatSync(path.join(root, f)); } catch { /* gone from the working tree */ }
      if (!stat || stat.isDirectory()) fs.rmSync(path.join(copy, f), { force: true, recursive: true });
    }
    const live = git(root, ["ls-files", "-co", "--exclude-standard", "-z"]).split("\0").filter(Boolean);
    for (const f of live) {
      const from = path.join(root, f), to = path.join(copy, f);
      let stat;
      try { stat = fs.lstatSync(from); } catch { continue; }
      fs.mkdirSync(path.dirname(to), { recursive: true });
      fs.rmSync(to, { force: true, recursive: true });
      if (stat.isSymbolicLink()) fs.symlinkSync(fs.readlinkSync(from), to);
      else if (stat.isFile()) fs.copyFileSync(from, to);
    }
  }
  for (const rel of link || []) {
    const from = path.join(root, rel), to = path.join(copy, rel);
    if (!fs.existsSync(from) || fs.existsSync(to)) continue;
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.symlinkSync(from, to, "junction");
  }
}

function hashTree(copy, rel) {
  const out = {};
  const walk = (r) => {
    const full = path.join(copy, r);
    let stat;
    try { stat = fs.lstatSync(full); } catch { out[r] = null; return; }
    if (stat.isDirectory()) { for (const name of fs.readdirSync(full).sort()) walk(path.posix.join(r, name)); return; }
    out[r] = stat.isFile() ? sha(fs.readFileSync(full)) : "not a regular file";
  };
  walk(rel.split(path.sep).join("/"));
  return out;
}

function runAll(root, spec, { rev, only, secrets }) {
  const { dir, copy, head } = makeCopy(root, rev, spec.link);
  const paths = [...new Set([copy, fs.realpathSync(copy)])].sort((a, b) => b.length - a.length);
  const scrubs = (spec.scrub || []).map(([re, to]) => [new RegExp(re, "g"), to ?? ""]);
  const withheld = Object.keys(process.env).filter(looksSecret).sort();
  const clean = (text) => {
    for (const p of paths) text = text.split(p).join("<copy>");
    if (secrets) for (const k of withheld) { const v = process.env[k]; if (v && v.length >= 8) text = text.split(v).join(`<${k} withheld>`); }
    for (const [re, to] of scrubs) text = text.replace(re, to);
    return text;
  };
  // Clean first, so a long output is hashed without the clone's path or a scrubbed value in it.
  const stream = (buf) => {
    const raw = buf.toString("utf8");
    // Bytes that are not text are kept as a digest of the bytes themselves: decoding them would lose the difference.
    if (!Buffer.from(raw, "utf8").equals(buf)) return { sha256: sha(buf), bytes: buf.length, binary: true };
    const text = clean(raw);
    return Buffer.byteLength(text) > KEEP ? { sha256: sha(text), bytes: Buffer.byteLength(text) } : text;
  };
  const env = { ...process.env, TZ: "UTC", NO_COLOR: "1" };
  if (!secrets) for (const k of withheld) delete env[k];
  const results = {};
  try {
    if (spec.setup) {
      const s = spawnSync(spec.setup, { cwd: copy, shell: true, env, encoding: "utf8", maxBuffer: 2 ** 30 });
      if (s.status !== 0) throw new UsageError(`The setup command failed (exit ${s.status}): ${clean(String(s.stderr || s.stdout || "")).trim().split("\n").slice(-3).join(" | ")}`);
    }
    for (const c of spec.cases) {
      if (only && c.name !== only) continue;
      const r = spawnSync(c.run, { cwd: path.join(copy, c.cwd || ""), shell: true, input: c.stdin ?? "", env: { ...env, ...(c.env || {}) }, timeout: (c.timeout || 120) * 1000, maxBuffer: 2 ** 30 });
      const files = {};
      for (const rel of c.files || []) Object.assign(files, hashTree(copy, rel));
      results[c.name] = {
        exit: r.status, signal: r.signal || null, timedOut: r.error?.code === "ETIMEDOUT" || undefined,
        stdout: stream(r.stdout || Buffer.alloc(0)), stderr: stream(r.stderr || Buffer.alloc(0)), files,
      };
    }
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  return { head, results, withheld: secrets ? 0 : withheld.length };
}

const firstDifference = (a, b) => {
  if (typeof a !== "string" || typeof b !== "string") return "content differs (kept as a hash)";
  const x = a.split("\n"), y = b.split("\n");
  let i = 0;
  while (i < x.length && i < y.length && x[i] === y[i]) i++;
  const show = (s) => (s === undefined ? "(nothing)" : JSON.stringify(s.length > 160 ? s.slice(0, 160) + "…" : s));
  return `line ${i + 1}: was ${show(x[i])}, now ${show(y[i])}`;
};

export function compare(golden, now) {
  const out = [];
  for (const [name, was] of Object.entries(golden)) {
    const is = now[name];
    if (!is) continue;
    const diffs = [];
    if (was.exit !== is.exit || was.signal !== is.signal) diffs.push(`exit: was ${was.signal || was.exit}, now ${is.signal || is.exit}`);
    for (const s of ["stdout", "stderr"]) if (JSON.stringify(was[s]) !== JSON.stringify(is[s])) diffs.push(`${s} ${firstDifference(was[s], is[s])}`);
    for (const f of new Set([...Object.keys(was.files || {}), ...Object.keys(is.files || {})])) {
      const a = was.files?.[f], b = is.files?.[f];
      if (a !== b) diffs.push(`file ${f}: ${a === undefined || a === null ? "was not written before" : b === undefined || b === null ? "is no longer written" : "content differs"}`);
    }
    out.push({ name, same: !diffs.length, diffs });
  }
  return out;
}

function main(argv) {
  const o = parseArgs(argv, SPEC);
  if (o.help) { console.log(USAGE); return 0; }
  const [command, casesArg] = o._;
  if (!["capture", "check"].includes(command) || !casesArg) throw new UsageError("Name a command (capture or check) and a cases file.");
  const casesFile = path.resolve(casesArg);
  const spec = readCases(casesFile);
  if (o.only && !spec.cases.some((c) => c.name === o.only)) throw new UsageError(`There is no case named ${o.only}.`);
  // The code under test is the checkout the command runs in (or --root), wherever the cases file is kept: a worker in
  // its own worktree checks its own change against cases the coordinator keeps in the main checkout.
  let root;
  if (o.root) root = repoRoot(path.resolve(o.root));
  else { try { root = repoRoot(process.cwd()); } catch { root = repoRoot(path.dirname(casesFile)); } }
  const goldenFile = casesFile.replace(/(\.json)?$/, ".golden.json");

  if (command === "capture") {
    const { head, results, withheld } = runAll(root, spec, { rev: o.rev || "HEAD", only: o.only, secrets: o["with-secrets"] });
    let kept = { results: {} };
    if (o.only && fs.existsSync(goldenFile)) kept = JSON.parse(fs.readFileSync(goldenFile, "utf8"));
    const merged = { commit: head, captured: new Date().toISOString().slice(0, 10), results: { ...(o.only ? kept.results : {}), ...results } };
    fs.writeFileSync(goldenFile, JSON.stringify(merged, null, 1) + "\n");
    const failing = Object.entries(results).filter(([, r]) => r.exit !== 0);
    console.log(`Captured ${Object.keys(results).length} case(s) at ${head.slice(0, 10)} into ${path.relative(process.cwd(), goldenFile) || goldenFile}.`);
    if (withheld) console.log(`  ${withheld} environment variable(s) with credential-like names were withheld from the commands (--with-secrets passes them).`);
    for (const [name, r] of failing) console.log(`  note: ${name} exits ${r.timedOut ? "by timeout" : r.signal || r.exit} on this commit; that is recorded as its behaviour.`);
    console.log(`Next: node golden.mjs check ${casesArg} --rev ${head.slice(0, 10)}   (the same commit must compare equal, or the cases are not repeatable)`);
    return 0;
  }

  if (!fs.existsSync(goldenFile)) { console.error(`Nothing captured yet. Run: golden.mjs capture ${casesArg} --rev <starting commit>`); return 3; }
  const golden = JSON.parse(fs.readFileSync(goldenFile, "utf8"));
  const { head, results, withheld } = runAll(root, spec, { rev: o.rev || null, only: o.only, secrets: o["with-secrets"] });
  const rows = compare(golden.results, results);
  const missing = spec.cases.filter((c) => (!o.only || c.name === o.only) && !(c.name in golden.results)).map((c) => c.name);
  // A captured case that has left the cases file is protection that quietly went away.
  const dropped = o.only ? [] : Object.keys(golden.results).filter((name) => !spec.cases.some((c) => c.name === name));
  const different = rows.filter((r) => !r.same);
  const report = { tool: "golden", checkout: root, against: golden.commit, checked: o.rev ? head : "working tree", cases: rows.length, different: different.length, notCaptured: missing, noLongerRun: dropped, withheld, rows };
  if (o.json) console.log(JSON.stringify(report, null, 1));
  else {
    console.log(`golden: ${rows.length} case(s) on ${o.rev ? head.slice(0, 10) : "the working tree"} of ${root} against ${String(golden.commit).slice(0, 10)}`);
    for (const r of different) { console.log(`  DIFFERENT  ${r.name}`); for (const d of r.diffs) console.log(`      ${d}`); }
    for (const name of missing) console.log(`  NOT CAPTURED  ${name} (added after the capture; capture it at the starting commit with --only)`);
    for (const name of dropped) console.log(`  NO LONGER RUN  ${name} (captured, but gone from the cases file; put it back, or capture again and say why it went)`);
    console.log(different.length ? `${different.length} of ${rows.length} differ.` : `All ${rows.length} identical.`);
    if (withheld) console.log(`${withheld} environment variable(s) with credential-like names were withheld from the commands (--with-secrets passes them).`);
  }
  return different.length || missing.length || dropped.length ? 1 : 0;
}

if (invokedDirectly(import.meta.url)) {
  try { process.exitCode = main(process.argv.slice(2)); }
  catch (error) {
    if (!(error instanceof UsageError)) throw error;
    console.error(`${error.message}\n${USAGE}`);
    process.exitCode = 2;
  }
}
