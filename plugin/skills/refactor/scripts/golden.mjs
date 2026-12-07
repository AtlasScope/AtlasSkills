#!/usr/bin/env node
// Did the code's observable behaviour change? Records what a set of commands prints, exits with and writes at the
// starting commit, then runs the same commands on later code and compares, byte for byte.
//
//   node golden.mjs capture <cases.json> --rev <starting commit> [--only <name>] [--root <checkout>]
//   node golden.mjs check   <cases.json> [--rev <commit>] [--only <name>] [--root <checkout>] [--json]
//
// The cases file:
//   { "setup": "npm run build",          optional; runs once per capture or check, before the cases
//     "copy":  ["node_modules"],         optional; folders Git ignores, copied from the checkout instead of installing
//     "scrub": [["\\d+ ms", "<time>"]],  optional; regular expressions replaced in output before comparing
//     "cases": [ { "name": "report",     unique
//                  "run": "node cli.js report data/sample.csv",
//                  "cwd": "tools",       optional, relative to the repository root
//                  "stdin": "",          optional text fed to the command
//                  "env": { "MODE": "x" }, optional extra environment (no credential-like names)
//                  "files": ["out"],     optional files or folders the command writes, compared by content
//                  "timeout": 120 } ] }  optional seconds, default 120
//
// `capture` builds a private copy of the starting commit, runs `setup` there once, then runs every case twice from
// that same prepared state. A case whose two runs differ is not repeatable and is not stored. The result goes to
// <cases>.golden.json beside the cases file and is never overwritten: --only adds a case not yet captured, at the
// same commit. `check` builds the same kind of copy from the checkout's working tree as it is now (tracked files plus
// untracked ones Git does not ignore), or from --rev, and compares. Exit 0: all the same. 1: something differs.
// 2: no valid comparison (usage error, a command that could not run, a timeout, a changed or missing case).
// 3: nothing captured yet.
//
// Isolation. Every case starts from the prepared state: the copy is checked after each case, and whatever the case
// changed in it is put back before the next one. Each run gets a private temp folder (TMPDIR, TMP, TEMP), emptied
// between cases. Setup and cases use the real home folder, so toolchains (rustup, pyenv, Go, package caches) work
// as they do by hand; commands can read and write it exactly as when you run them yourself, and its path is
// written <home> in what is kept. The environment is small: PATH and the variables the operating system needs,
// variables naming a location (ending in HOME, ROOT, DIR or PATH), a short list of toolchain settings, and
// never a variable whose name looks like a credential. TZ=UTC, LC_ALL=C and NO_COLOR=1 are set, and Git sees no
// user or system configuration. A case's leftover background processes are stopped when it ends. This is not a
// sandbox: commands run with your permissions, files and network.
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { UsageError, git, invokedDirectly, parseArgs, repoRoot, revParse } from "./lib/repo.mjs";

const SPEC = { root: "string", rev: "string", only: "string", json: "boolean", help: "boolean" };
const USAGE = "Usage: golden.mjs capture <cases.json> --rev <commit> [--only <name>] [--root <checkout>]\n"
  + "       golden.mjs check <cases.json> [--rev <commit>] [--only <name>] [--root <checkout>] [--json]";
const VERSION = 4;
const KEEP_AS_TEXT = 4 * 1024 * 1024;   // longer output is kept as a digest
const MAX_OUTPUT = 256 * 1024 * 1024;   // more than this is an execution failure
const WINDOWS = process.platform === "win32";

const sha256 = (data) => createHash("sha256").update(data).digest("hex");

// A credential-like variable name. Cases may not set these, so a real secret is not written into a cases file.
const CREDENTIAL_NAME = new RegExp([
  "TOKEN", "SECRET", "PASSWORD", "PASSWD", "CREDENTIAL", "PRIVATE", "API_?KEY", "_KEY$", "^KEY$", "AUTH",
  "DATABASE_URL", "_DSN$", "CONNECTION_STRING", "WEBHOOK", "COOKIE",
].join("|"), "i");
export const looksSecret = (name) => CREDENTIAL_NAME.test(name);
// Variables the instrument sets itself for every command.
const OWNED_NAMES = /^(TMPDIR|TMP|TEMP)$/i;
// Variables inherited from the caller, unless their name looks like a credential.
const INHERITED_NAMES = new RegExp(`^(${[
  "PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "COMSPEC", "SYSTEMDRIVE", "PROCESSOR_ARCHITECTURE",
  "NUMBER_OF_PROCESSORS", "HOME", "USERPROFILE", "APPDATA", "LOCALAPPDATA", "LANG", "SHELL", "USER", "LOGNAME",
  "CC", "CXX", "CFLAGS", "CXXFLAGS", "LDFLAGS", "SDKROOT", "VIRTUAL_ENV", "CONDA_PREFIX", "CONDA_DEFAULT_ENV",
  "NODE_OPTIONS", "RUSTUP_TOOLCHAIN", "GOFLAGS", "GOBIN", "GOCACHE", "GOMODCACHE",
].join("|")})$`, "i");
const LOCATION_NAME = /(HOME|ROOT|DIRS?|PATH)$/i;
const inherited = (name) => (INHERITED_NAMES.test(name) || LOCATION_NAME.test(name))
  && !/^GIT_/i.test(name) && !looksSecret(name);

// ---------------------------------------------------------------------------------------------------------------
// The cases file

function check(condition, message) {
  if (!condition) throw new UsageError(message);
}

const isPlainObject = (x) => x !== null && typeof x === "object" && !Array.isArray(x);

/** A path inside the checkout, written with forward slashes, never into .git. Returns it normalised. */
function insidePath(value, label) {
  const ok = typeof value === "string" && value !== "" && !value.includes("\0") && !value.includes("\\")
    && !path.posix.isAbsolute(value) && !path.win32.isAbsolute(value) && !value.split("/").includes("..");
  check(ok, `${label}: "${value}" must be a relative path inside the repository, written with forward slashes.`);
  const normal = path.posix.normalize(value).replace(/\/$/, "");
  const intoGit = normal.split("/").some((part) => part.toLowerCase() === ".git");
  check(!intoGit, `${label}: paths inside .git are not allowed.`);
  return normal;
}

function seconds(value, fallback, label) {
  if (value === undefined) return fallback;
  const valid = Number.isInteger(value) && value > 0 && value <= 7200;
  check(valid, `${label}: use a whole number of seconds from 1 to 7200.`);
  return value;
}

function onlyFields(object, allowed, label) {
  for (const key of Object.keys(object)) check(allowed.includes(key), `${label}: unknown field "${key}".`);
}

export function readCases(file) {
  let raw;
  try { raw = JSON.parse(fs.readFileSync(file, "utf8")); }
  catch (error) { throw new UsageError(`Could not read ${file}: ${error.message}`); }
  check(isPlainObject(raw), `${file} must hold a JSON object.`);
  check(!("link" in raw), `"link" is no longer supported: use "copy" (a private copy per run) or "setup".`);
  onlyFields(raw, ["setup", "setupTimeout", "copy", "scrub", "cases"], "The cases file");

  check(raw.setup === undefined || (typeof raw.setup === "string" && raw.setup.trim() !== ""),
    `"setup" must be a command.`);
  check(raw.copy === undefined || Array.isArray(raw.copy), `"copy" must be a list of folders.`);
  const copy = (raw.copy ?? []).map((p) => insidePath(p, `"copy" entry`));
  check(!copy.includes("."), `"copy" names folders Git ignores, such as node_modules, not the whole repository.`);
  check(raw.scrub === undefined || Array.isArray(raw.scrub), `"scrub" must be a list of [pattern, replacement] pairs.`);
  const scrub = (raw.scrub ?? []).map((pair) => {
    check(Array.isArray(pair) && pair.length === 2 && pair.every((x) => typeof x === "string"),
      `Each "scrub" entry is a [pattern, replacement] pair of strings.`);
    try { new RegExp(pair[0], "g"); }
    catch { throw new UsageError(`Scrub pattern ${JSON.stringify(pair[0])} is not valid.`); }
    return pair;
  });

  check(Array.isArray(raw.cases) && raw.cases.length > 0, `${file} has no "cases" list.`);
  const names = new Set();
  const cases = raw.cases.map((c, i) => {
    check(isPlainObject(c), `Case ${i + 1} must be an object.`);
    onlyFields(c, ["name", "run", "cwd", "stdin", "env", "files", "timeout"], `Case ${i + 1}`);
    check(typeof c.name === "string" && c.name.trim() !== "" && !/[\x00-\x1f\x7f]/.test(c.name),
      `Case ${i + 1} needs a "name" of printable text.`);
    check(!names.has(c.name), `Two cases are named ${c.name}.`);
    names.add(c.name);
    check(typeof c.run === "string" && c.run.trim() !== "", `Case ${c.name} needs a "run" command.`);
    check(c.stdin === undefined || typeof c.stdin === "string", `Case ${c.name}: "stdin" must be text.`);
    check(c.env === undefined || isPlainObject(c.env), `Case ${c.name}: "env" must be an object.`);
    for (const [key, value] of Object.entries(c.env ?? {})) {
      check(/^[A-Za-z_][A-Za-z0-9_]*$/.test(key) && typeof value === "string" && !value.includes("\0"),
        `Case ${c.name}: environment entry ${key} must be a name and a text value.`);
      check(!OWNED_NAMES.test(key), `Case ${c.name}: ${key} is set by the instrument and cannot be changed.`);
      check(!looksSecret(key), `Case ${c.name}: ${key} looks like a credential. Cases must not carry real secrets; `
        + `if the code needs a dummy value, set it inside "run".`);
    }
    check(c.files === undefined || Array.isArray(c.files), `Case ${c.name}: "files" must be a list.`);
    const files = (c.files ?? []).map((p) => insidePath(p, `Case ${c.name} file`));
    check(!files.includes("."), `Case ${c.name}: list the files or folders it writes, not the whole repository.`);
    return {
      name: c.name,
      run: c.run,
      cwd: c.cwd === undefined || c.cwd === "" || c.cwd === "." ? "." : insidePath(c.cwd, `Case ${c.name} cwd`),
      stdin: c.stdin ?? "",
      env: Object.fromEntries(Object.entries(c.env ?? {}).sort(([a], [b]) => (a < b ? -1 : 1))),
      files,
      timeout: seconds(c.timeout, 120, `Case ${c.name} timeout`),
    };
  });
  return {
    setup: raw.setup ?? null,
    setupTimeout: seconds(raw.setupTimeout, 900, "setupTimeout"),
    copy,
    scrub,
    cases,
  };
}

// What a baseline depends on, as digests: the shared configuration and each case's definition.
const configDigest = (spec) => sha256(JSON.stringify([spec.setup, spec.setupTimeout, spec.copy, spec.scrub]));
const caseDigest = (c) => sha256(JSON.stringify([c.name, c.run, c.cwd, c.stdin, c.env, c.files, c.timeout]));

// ---------------------------------------------------------------------------------------------------------------
// Paths in the copy

function lstatOrNull(p) {
  try { return fs.lstatSync(p); }
  catch (error) { if (error.code === "ENOENT" || error.code === "ENOTDIR") return null; throw error; }
}

const within = (base, p) => {
  const rel = path.relative(base, p);
  return rel === "" || (!path.isAbsolute(rel) && rel !== ".." && !rel.startsWith(`..${path.sep}`));
};
const intoGitFolder = (base, p) => path.relative(base, p).split(path.sep).some((s) => s.toLowerCase() === ".git");

/** `base` joined with a repository path, refusing to pass through a symlinked folder on the way. */
function safeJoin(base, rel) {
  const parts = rel === "." ? [] : rel.split("/");
  let at = base;
  for (const part of parts.slice(0, -1)) {
    at = path.join(at, part);
    check(!lstatOrNull(at)?.isSymbolicLink(), `${rel} passes through a symlinked folder, which is not supported.`);
  }
  return path.join(base, ...parts);
}

/** A symlink's target, if it stays inside `base` and out of .git. */
function safeLinkTarget(base, link) {
  const target = fs.readlinkSync(link);
  const resolved = path.resolve(path.dirname(link), target);
  const ok = !path.isAbsolute(target) && !path.win32.isAbsolute(target) && within(base, resolved)
    && !intoGitFolder(base, resolved);
  check(ok, `The symlink ${path.relative(base, link)} points outside the repository (${target}). `
    + "The instrument refuses to copy it, so commands cannot write through it into your files.");
  return target;
}

/** Every entry in the copy is a file, a folder or a symlink that stays inside. */
function validateTree(base, dir = base) {
  for (const name of fs.readdirSync(dir)) {
    if (dir === base && name === ".git") continue;
    const full = path.join(dir, name);
    const stat = fs.lstatSync(full);
    if (stat.isSymbolicLink()) safeLinkTarget(base, full);
    else if (stat.isDirectory()) validateTree(base, full);
    else check(stat.isFile(), `Unsupported special file: ${path.relative(base, full)}`);
  }
}

/** Everything in the copy that a command could change: each path with its kind, mode, size and time. */
function snapshot(base) {
  const entries = new Map();
  const walk = (dir, prefix) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const rel = `${prefix}${entry.name}`;
      const s = fs.lstatSync(path.join(dir, entry.name), { bigint: true });
      entries.set(rel, { folder: entry.isDirectory(), sign: `${s.mode}:${s.size}:${s.mtimeNs}` });
      if (entry.isDirectory()) walk(path.join(dir, entry.name), `${rel}/`);
    }
  };
  walk(base, "");
  return entries;
}

/**
 * Put back what a case changed: paths it added are removed, paths it changed or removed are copied again from
 * the template. Returns false when nothing had changed.
 */
function restore(tree) {
  const now = snapshot(tree.work);
  const changed = [];
  for (const [rel, was] of tree.state) {
    const is = now.get(rel);
    if (!is || is.folder !== was.folder || (!was.folder && is.sign !== was.sign)) changed.push(rel);
  }
  for (const rel of now.keys()) if (!tree.state.has(rel)) changed.push(rel);
  const folderTimes = [...tree.state].some(([rel, was]) => was.folder && now.get(rel)?.sign !== was.sign);
  if (!changed.length && !folderTimes) return false;
  // Shortest paths first, so a replaced folder is copied whole and its contents are not visited again.
  const done = [];
  for (const rel of changed.sort((a, b) => a.length - b.length)) {
    if (done.some((d) => rel.startsWith(`${d}/`))) continue;
    const target = path.join(tree.work, rel);
    fs.rmSync(target, { recursive: true, force: true });
    if (tree.state.has(rel)) {
      fs.mkdirSync(path.dirname(target), { recursive: true });
      copyTree(path.join(tree.template, rel), target);
    }
    done.push(rel);
  }
  tree.state = snapshot(tree.work);
  return true;
}

/** Delete a run's folders without making the caller wait: a large copy can take seconds to remove. */
function discard(run) {
  runFolders.delete(run);
  const code = `require("fs").rmSync(${JSON.stringify(run)}, { recursive: true, force: true })`;
  try {
    spawn(process.execPath, ["-e", code], { detached: true, stdio: "ignore", windowsHide: true }).unref();
  } catch {
    fs.rmSync(run, { recursive: true, force: true });
  }
}

// ---------------------------------------------------------------------------------------------------------------
// Running a command

/** Stop a process and everything it started. On POSIX each command leads its own process group. */
function stopTree(pid) {
  if (WINDOWS) {
    spawn("taskkill", ["/pid", String(pid), "/T", "/F"], { stdio: "ignore", windowsHide: true });
    return;
  }
  try { process.kill(-pid, "SIGKILL"); } catch { /* already gone */ }
}

function groupStillRunning(pid) {
  if (WINDOWS) return false;
  try { process.kill(-pid, 0); return true; } catch { return false; }
}

/**
 * Run a shell command and wait for it. Returns its exit status and output, whether it timed out, overflowed or
 * left processes behind. Anything it started is stopped before this returns.
 */
const running = new Set();
const runFolders = new Set();
let stopping = false;
function stopAllOnSignal() {
  if (stopping) return;
  stopping = true;
  for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"]) {
    process.once(signal, () => {
      for (const pid of running) stopTree(pid);
      for (const run of runFolders) discard(run);
      process.exit(130);
    });
  }
}

function runCommand(command, { cwd, env, input = "", timeoutSeconds }) {
  stopAllOnSignal();
  return new Promise((resolve) => {
    const child = spawn(command, { cwd, env, shell: true, detached: !WINDOWS, windowsHide: true });
    if (child.pid) running.add(child.pid);
    const out = { stdout: [], stderr: [], bytes: 0 };
    const result = { status: null, signal: null, timedOut: false, overflow: false, leftBehind: false, error: null };
    // A process that left the group (setsid, a daemon) can hold the output open after the command ended.
    const letGo = () => { child.stdout.destroy(); child.stderr.destroy(); };
    const collect = (stream) => (chunk) => {
      out[stream].push(chunk);
      out.bytes += chunk.length;
      if (out.bytes > MAX_OUTPUT && !result.overflow) { result.overflow = true; stopTree(child.pid); letGo(); }
    };
    child.stdout.on("data", collect("stdout"));
    child.stderr.on("data", collect("stderr"));
    child.stdin.on("error", () => { /* the command did not read its input */ });
    child.stdin.end(input);
    const timer = setTimeout(() => {
      result.timedOut = true;
      stopTree(child.pid);
      setTimeout(letGo, 2000).unref();
    }, timeoutSeconds * 1000);
    let grace = null;
    child.on("error", (error) => { result.error = error; });
    child.on("exit", (status, signal) => {
      result.status = status;
      result.signal = signal;
      // Background processes would otherwise keep running into the next case, or keep the output open.
      if (child.pid && groupStillRunning(child.pid)) { result.leftBehind = true; stopTree(child.pid); }
      grace = setTimeout(() => { result.leftBehind = true; letGo(); }, 2000);
    });
    child.on("close", () => {
      clearTimeout(timer);
      clearTimeout(grace);
      running.delete(child.pid);
      resolve({ ...result, stdout: Buffer.concat(out.stdout), stderr: Buffer.concat(out.stderr) });
    });
  });
}

/** Why a finished command gives no valid observation, or null when it ran. */
function executionFailure(r) {
  if (r.error) return `could not start (${r.error.code || r.error.message})`;
  if (r.timedOut) return "timed out";
  if (r.overflow) return `wrote more than ${MAX_OUTPUT / 1024 / 1024} MB`;
  if (r.signal) return `was stopped by ${r.signal}`;
  if (!WINDOWS && (r.status === 126 || r.status === 127)) return `exited ${r.status}: the shell could not run it`;
  if (WINDOWS && r.status === 9009) return "exited 9009: the shell could not find it";
  return null;
}

const lastLines = (text, n) => text.trim().split("\n").slice(-n).join("\n");

/** The line of an error output most likely to say what went wrong. */
function telltaleLine(text) {
  const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
  return lines.find((l) => /error|cannot|not found|no such|failed|denied/i.test(l)) ?? lines.at(-1) ?? "";
}

// ---------------------------------------------------------------------------------------------------------------
// The prepared copy

/** The environment of setup and every case: inherited where safe, a private temp folder, fixed locale. */
function commandEnvironment(run, extra = {}) {
  const env = {};
  for (const [key, value] of Object.entries(process.env)) if (inherited(key)) env[key] = value;
  const tmp = path.join(run, "tmp");
  return {
    ...env,
    TMPDIR: tmp, TMP: tmp, TEMP: tmp,
    TZ: "UTC", LC_ALL: "C", NO_COLOR: "1",
    GIT_CONFIG_NOSYSTEM: "1", GIT_CONFIG_GLOBAL: os.devNull, GIT_TERMINAL_PROMPT: "0",
    ...extra,
  };
}

function freshTemp(run) {
  fs.rmSync(path.join(run, "tmp"), { recursive: true, force: true });
  fs.mkdirSync(path.join(run, "tmp"));
}

/** Git in the copy, with no user or system configuration and no hooks. */
function gitInCopy(cwd, args, run) {
  return git(cwd, ["-c", `core.hooksPath=${os.devNull}`, ...args], { env: commandEnvironment(run) });
}

function cloneCommit(root, work, commit, run) {
  const parent = path.dirname(work);
  // --no-local copies the objects, so nothing in the copy refers back to the checkout's object store.
  const env = commandEnvironment(run);
  const cloneArgs = ["clone", "--quiet", "--no-local", "--no-checkout", "--", root, work];
  git(parent, cloneArgs, { env });
  // A worktree can sit on a commit no branch reaches; fetch it by id when the clone lacks it.
  if (git(work, ["cat-file", "-e", `${commit}^{commit}`], { env, allowFail: true }) === null) {
    git(work, ["fetch", "--quiet", "--no-tags", "--", root, commit], { env });
  }
  // The copy sees no user or system configuration, so line-ending conversion set there would apply to the
  // checkout's working tree and not to this copy of a commit. Carry it over.
  for (const name of ["core.autocrlf", "core.eol"]) {
    const value = (git(root, ["config", "--get", name], { allowFail: true }) || "").trim();
    if (value) gitInCopy(work, ["config", name, value], run);
  }
  gitInCopy(work, ["checkout", "--quiet", "--detach", commit], run);
  const staged = gitInCopy(work, ["ls-files", "--stage", "-z"], run).split("\0");
  const gitlinks = staged.filter((line) => line.startsWith("160000 "));
  check(gitlinks.length === 0, `Submodules are not supported: ${gitlinks.map((l) => l.split("\t")[1]).join(", ")}. `
    + "Their contents would be missing from the copy.");
}

/**
 * Make the copy hold the checkout's working tree: edits, deletions and untracked files Git does not ignore.
 * The cases file and its baseline are left out when they are untracked, so their appearance is not a difference.
 */
function overlayWorkingTree(root, work, run, ownFiles) {
  const atCommit = gitInCopy(work, ["ls-files", "-z"], run).split("\0").filter(Boolean);
  for (const f of atCommit) {
    const now = lstatOrNull(safeJoin(root, f));
    if (!now || now.isDirectory()) fs.rmSync(safeJoin(work, f), { recursive: true, force: true });
  }
  const live = new Set(git(root, ["ls-files", "--cached", "--others", "--exclude-standard", "-z"]).split("\0"));
  for (const f of live) {
    if (!f || ownFiles.includes(f)) continue;
    const from = safeJoin(root, f), to = safeJoin(work, f);
    const stat = lstatOrNull(from);
    if (!stat) continue; // deleted in the working tree
    check(!stat.isDirectory(), `${f} is a nested repository or submodule, which is not supported.`);
    check(stat.isFile() || stat.isSymbolicLink(), `${f} is a special file, which is not supported.`);
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.rmSync(to, { recursive: true, force: true });
    if (stat.isSymbolicLink()) fs.symlinkSync(safeLinkTarget(root, from), to);
    else { fs.copyFileSync(from, to, fs.constants.COPYFILE_FICLONE); fs.chmodSync(to, stat.mode & 0o777); }
  }
}

/** Git filters (LFS, git-crypt) change file content between the commit and the working tree. */
function filtersInUse(work, run) {
  const files = gitInCopy(work, ["ls-files", "-z"], run);
  if (!files) return [];
  const out = git(work, ["check-attr", "-z", "--stdin", "filter"], { input: files, env: commandEnvironment(run) });
  const fields = out.split("\0");
  const names = new Set();
  for (let i = 0; i + 2 < fields.length; i += 3) {
    if (!["unspecified", "unset"].includes(fields[i + 2])) names.add(fields[i + 2]);
  }
  return [...names];
}

const COPY_ON_WRITE = { recursive: true, verbatimSymlinks: true, mode: fs.constants.COPYFILE_FICLONE };

/** Copy a file or a folder, copy-on-write where the file system can. Sockets, pipes and devices cannot be copied. */
function copyTree(from, to) {
  try { fs.cpSync(from, to, COPY_ON_WRITE); }
  catch (error) {
    if (!String(error.code).startsWith("ERR_FS_CP_")) throw error;
    throw new UsageError(`A socket, pipe or other special file is in the way, left by setup or a case, and cannot be `
      + `copied: ${error.message}\nNo valid comparison.`);
  }
}

/**
 * Build the state every case starts from: a clone at `commit`, with the working tree laid over it when asked,
 * the `copy` folders, and `setup` run once. When more than one case will run, it is kept as a template and each
 * case runs in a copy of it at the same fixed path, so absolute paths written by setup stay valid.
 */
async function prepare(root, spec, { commit, workingTree, reusable, ownFiles = [] }) {
  const run = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "refactor-golden-")));
  runFolders.add(run);
  stopAllOnSignal();
  const work = path.join(run, "copy"), template = path.join(run, "template");
  const tree = { run, work, template, reusable, ready: true, state: null, notes: [], cleaner: null };
  try {
    freshTemp(run);
    cloneCommit(root, work, commit, run);
    if (workingTree) overlayWorkingTree(root, work, run, ownFiles);
    const filters = filtersInUse(work, run);
    if (filters.length) {
      tree.notes.push(`files use the Git filter ${filters.join(", ")}: a commit holds their stored form, `
        + "the working tree their filtered form, so the two may differ for that reason alone");
    }
    for (const rel of spec.copy) {
      const from = safeJoin(root, rel);
      check(lstatOrNull(from), `"copy": ${rel} does not exist in ${root}.`);
      // Tracked files must come from the commit being tested. Copied from the checkout, they would put today's
      // code under the starting commit, and the comparison would pass whatever changed.
      const tracked = gitInCopy(work, ["ls-files", "--", `:(literal)${rel}`], run)
        || git(root, ["ls-files", "--", `:(literal)${rel}`]);
      check(!tracked, `"copy": ${rel} holds files Git tracks. Copy only folders Git ignores, such as installed `
        + "dependencies; tracked files come from the commit being tested.");
      copyTree(from, safeJoin(work, rel));
    }
    validateTree(work);
    tree.cleaner = makeCleaner([work, run], spec.scrub);
    if (spec.setup) {
      const env = commandEnvironment(run);
      const r = await runCommand(spec.setup, { cwd: work, env, timeoutSeconds: spec.setupTimeout });
      const failure = executionFailure(r) ?? (r.status !== 0 ? `exited ${r.status}` : null);
      if (failure) {
        const output = tree.cleaner(Buffer.concat([r.stdout, r.stderr]).toString("utf8"));
        throw new UsageError(`Setup ${failure}; no valid comparison. Its last lines:\n${lastLines(output, 15)}`);
      }
    }
    if (reusable) {
      fs.renameSync(work, template);
      tree.ready = false;
    }
    return tree;
  } catch (error) {
    runFolders.delete(run);
    fs.rmSync(run, { recursive: true, force: true });
    throw error;
  }
}

/** Replaces the copy's own paths and the home folder with fixed words, then applies the scrub patterns. */
function makeCleaner([work, run], scrub) {
  const home = os.homedir();
  const places = [[work, "<copy>"], [run, "<run>"], ...(home && home.length > 1 ? [[home, "<home>"]] : [])];
  const spellings = places
    .flatMap(([p, word]) => [[p, word], [p.replace(/^\/private\//, "/"), word]])
    .sort((a, b) => b[0].length - a[0].length);
  const patterns = scrub.map(([re, to]) => [new RegExp(re, "g"), to]);
  return (text) => {
    for (const [p, word] of spellings) text = text.split(p).join(word);
    for (const [re, to] of patterns) text = text.replace(re, to);
    return text;
  };
}

/** Run one case from the prepared state and record what it did. */
async function runCase(tree, c) {
  if (!tree.ready) {
    check(tree.reusable, "Internal error: a single-use copy was used twice.");
    if (tree.state) restore(tree);
    else {
      copyTree(tree.template, tree.work);
      tree.state = snapshot(tree.work);
    }
    tree.ready = true;
  }
  freshTemp(tree.run);
  const cwd = safeJoin(tree.work, c.cwd);
  const cwdStat = lstatOrNull(cwd);
  check(cwdStat?.isDirectory(), `Case ${c.name}: the folder ${c.cwd} does not exist at this commit.`);
  const r = await runCommand(c.run, {
    cwd, env: commandEnvironment(tree.run, c.env), input: c.stdin, timeoutSeconds: c.timeout,
  });
  const failure = executionFailure(r);
  if (failure) {
    const stderr = lastLines(tree.cleaner(r.stderr.toString("utf8")), 5);
    throw new UsageError(`Case ${c.name} ${failure}; no valid comparison.${stderr ? `\n${stderr}` : ""}`);
  }
  const files = {};
  for (const rel of c.files) Object.assign(files, describeFiles(tree, rel));
  // Whatever the case changed in the copy is put back before the next case runs.
  tree.ready = false;
  return {
    result: {
      exit: r.status,
      stdout: recordStream(r.stdout, tree.cleaner),
      stderr: recordStream(r.stderr, tree.cleaner),
      files,
    },
    leftBehind: r.leftBehind,
  };
}

/** Text output is kept, cleaned; long text as a digest of the cleaned text; bytes that are not text as their digest. */
function recordStream(buffer, clean) {
  const text = buffer.toString("utf8");
  if (!Buffer.from(text, "utf8").equals(buffer)) return { sha256: sha256(buffer), bytes: buffer.length, binary: true };
  const cleaned = clean(text);
  const bytes = Buffer.byteLength(cleaned);
  return bytes > KEEP_AS_TEXT ? { sha256: sha256(cleaned), bytes } : cleaned;
}

/** What a listed output path holds after the case: each file's digest, each symlink's target, empty for missing. */
function describeFiles(tree, rel) {
  const out = {};
  const walk = (key, full) => {
    const stat = lstatOrNull(full);
    if (!stat) out[key] = null;
    else if (stat.isSymbolicLink()) out[key] = { symlink: tree.cleaner(fs.readlinkSync(full)) };
    else if (stat.isDirectory()) {
      out[key] = { folder: true };
      for (const name of fs.readdirSync(full).sort()) walk(`${key}/${name}`, path.join(full, name));
    } else if (stat.isFile()) {
      out[key] = { sha256: sha256(fs.readFileSync(full)), executable: (stat.mode & 0o111) !== 0 };
    } else out[key] = { special: true };
  };
  walk(rel, safeJoin(tree.work, rel));
  return out;
}

// ---------------------------------------------------------------------------------------------------------------
// The baseline file

const isDigest = (s) => typeof s === "string" && /^[a-f0-9]{64}$/.test(s);
const validStream = (s) => typeof s === "string"
  || (isPlainObject(s) && isDigest(s.sha256) && Number.isInteger(s.bytes) && s.bytes >= 0);

/** The baseline as { commit, config, cases: Map(name -> { definition, exit, stdout, stderr, files }) }. */
function loadBaseline(file) {
  let raw;
  try { raw = JSON.parse(fs.readFileSync(file, "utf8")); }
  catch (error) { throw new UsageError(`Could not read the baseline ${file}: ${error.message}`); }
  const legacy = `${file} is not a baseline this version reads. Keep it, and capture a new one under a new cases `
    + "file name at the original commit.";
  check(isPlainObject(raw) && raw.version === VERSION, legacy);
  check(typeof raw.commit === "string" && /^[a-f0-9]{40,64}$/.test(raw.commit) && isDigest(raw.config)
    && isPlainObject(raw.cases), `${file} is damaged.`);
  const cases = new Map(Object.entries(raw.cases));
  check(cases.size > 0, `${file} holds no cases.`);
  for (const [name, r] of cases) {
    const ok = isPlainObject(r) && isDigest(r.definition) && Number.isInteger(r.exit)
      && validStream(r.stdout) && validStream(r.stderr) && isPlainObject(r.files);
    check(ok, `${file} is damaged at case ${name}.`);
  }
  return { commit: raw.commit, config: raw.config, cases };
}

function saveBaseline(file, baseline, { replace }) {
  const body = JSON.stringify({
    version: VERSION,
    tool: "refactor golden",
    commit: baseline.commit,
    config: baseline.config,
    cases: Object.fromEntries(baseline.cases),
  }, null, 1) + "\n";
  if (!replace) { fs.writeFileSync(file, body, { flag: "wx", mode: 0o600 }); return; }
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, body, { flag: "wx", mode: 0o600 });
  fs.renameSync(tmp, file);
}

// ---------------------------------------------------------------------------------------------------------------
// Comparing

const firstDifference = (a, b) => {
  if (typeof a !== "string" || typeof b !== "string") return "content differs (kept as a digest)";
  const x = a.split("\n"), y = b.split("\n");
  let i = 0;
  while (i < x.length && i < y.length && x[i] === y[i]) i++;
  const show = (s) => (s === undefined ? "(nothing)" : JSON.stringify(s.length > 160 ? `${s.slice(0, 160)}...` : s));
  return `line ${i + 1}: was ${show(x[i])}, now ${show(y[i])}`;
};

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** The differences between two recorded results of one case, in words. Empty when they are the same. */
export function differences(was, now) {
  const diffs = [];
  if (was.exit !== now.exit) diffs.push(`exit: was ${was.exit}, now ${now.exit}`);
  for (const s of ["stdout", "stderr"]) {
    if (!same(was[s], now[s])) diffs.push(`${s} ${firstDifference(was[s], now[s])}`);
  }
  const paths = [...new Set([...Object.keys(was.files), ...Object.keys(now.files)])].sort();
  for (const f of paths) {
    const a = was.files[f] ?? null, b = now.files[f] ?? null;
    if (same(a, b)) continue;
    diffs.push(`file ${f}: ${a === null ? "was not there before" : b === null ? "is no longer there" : "differs"}`);
  }
  return diffs;
}

// ---------------------------------------------------------------------------------------------------------------
// Commands

function findRoot(o, casesFile) {
  if (o.root) return repoRoot(path.resolve(o.root));
  try { return repoRoot(process.cwd()); } catch { return repoRoot(path.dirname(casesFile)); }
}

const short = (sha) => sha.slice(0, 10);

/** Whether the working tree differs from its commit, not counting the cases file and its baseline. */
function hasChanges(root, ownFiles) {
  const exclude = ownFiles.map((f) => path.relative(root, f)).filter((rel) => !rel.startsWith(".."))
    .map((rel) => `:(exclude,literal)${rel.split(path.sep).join("/")}`);
  return git(root, ["status", "--porcelain", "-z", "--untracked-files=all", "--", ".", ...exclude]) !== "";
}
const subjectOf = (root, sha) => (git(root, ["log", "-1", "--format=%s", sha], { allowFail: true }) || "").trim();

async function capture(o, spec, casesFile, baselineFile, root) {
  const old = fs.existsSync(baselineFile) ? loadBaseline(baselineFile) : null;
  check(!old || o.only, `${path.basename(baselineFile)} already exists and is never overwritten. To add a case, `
    + "capture it with --only. To change a captured case, start a new cases file and keep this one.");
  check(old || o.rev, "Name the starting commit with --rev: the baseline must come from the code before the refactor.");
  const commit = old ? old.commit : revParse(root, o.rev);
  if (old && o.rev) check(revParse(root, o.rev) === old.commit, `This baseline is at ${short(old.commit)}; `
    + "every case in it is captured at that commit.");
  if (old) {
    check(old.config === configDigest(spec), "setup, copy or scrub changed since the baseline was captured. "
      + "Put them back, or start a new cases file.");
    check(!old.cases.has(o.only), `${o.only} is already captured, and a capture is never overwritten.`);
  }
  const selected = spec.cases.filter((c) => !o.only || c.name === o.only);
  const cases = new Map(old?.cases ?? []);
  const notes = [];
  const tree = await prepare(root, spec, { commit, workingTree: false, reusable: true });
  try {
    for (const c of selected) {
      const first = await runCase(tree, c);
      const second = await runCase(tree, c);
      const diffs = differences(first.result, second.result);
      check(!diffs.length, `Case ${c.name} is not repeatable: two runs of the same commit differ.\n  `
        + `${diffs.join("\n  ")}\nPin the clock, seed or order in the command, or scrub the varying part.`);
      if (first.leftBehind) notes.push(`${c.name} left processes running; they were stopped when it ended`);
      if (first.result.exit !== 0) {
        const why = typeof first.result.stderr === "string" ? telltaleLine(first.result.stderr) : "";
        notes.push(`${c.name} exits ${first.result.exit} at this commit${why ? `: ${why}` : ""}. That is recorded as `
          + "its behaviour; if it fails because something is missing from the copy, fix the case instead");
      }
      cases.set(c.name, { definition: caseDigest(c), ...first.result });
    }
  } finally {
    discard(tree.run);
  }
  saveBaseline(baselineFile, { commit, config: configDigest(spec), cases }, { replace: Boolean(old) });
  const at = `${short(commit)} (${subjectOf(root, commit)})`;
  console.log(`Captured ${selected.length} case(s) at ${at} into ${baselineFile}.`);
  console.log("Each case ran twice from the same prepared state and gave the same result both times.");
  for (const note of [...tree.notes, ...notes]) console.log(`  note: ${note}`);
  return 0;
}

async function compareRun(o, spec, casesFile, baselineFile, root) {
  if (!fs.existsSync(baselineFile)) {
    console.error(`Nothing captured yet. Run: golden.mjs capture ${casesFile} --rev <starting commit>`);
    return 3;
  }
  const baseline = loadBaseline(baselineFile);
  const selected = spec.cases.filter((c) => !o.only || c.name === o.only);
  const problems = [];
  if (baseline.config !== configDigest(spec)) problems.push("setup, copy or scrub changed since the capture");
  for (const c of selected) {
    const kept = baseline.cases.get(c.name);
    if (!kept) problems.push(`${c.name} was never captured (capture it with --only at the starting commit)`);
    else if (kept.definition !== caseDigest(c)) problems.push(`${c.name} was changed since it was captured`);
  }
  if (!o.only) {
    for (const name of baseline.cases.keys()) {
      if (spec.cases.some((c) => c.name === name)) continue;
      problems.push(`${name} was captured but is gone from the cases file`);
    }
  }
  check(!problems.length, `No valid comparison:\n  ${problems.join("\n  ")}`);

  const head = revParse(root, o.rev || "HEAD");
  const dirty = !o.rev && hasChanges(root, [casesFile, baselineFile]);
  const ownFiles = [casesFile, baselineFile].map((f) => path.relative(root, f).split(path.sep).join("/"));
  const options = { commit: head, workingTree: !o.rev, reusable: selected.length > 1, ownFiles };
  const tree = await prepare(root, spec, options);
  const rows = [], notes = [...tree.notes];
  try {
    for (const c of selected) {
      const now = await runCase(tree, c);
      if (now.leftBehind) notes.push(`${c.name} left processes running; they were stopped when it ended`);
      rows.push({ name: c.name, diffs: differences(baseline.cases.get(c.name), now.result) });
    }
  } finally {
    discard(tree.run);
  }

  const failing = selected.filter((c) => baseline.cases.get(c.name).exit !== 0);
  if (failing.length) {
    notes.push(`${failing.length} case(s) exit nonzero in the baseline (${failing.map((c) => c.name).join(", ")}). `
      + "Where they still do, a failure was compared with a failure; make sure that is the behaviour you meant to pin");
  }
  if (head === baseline.commit && !dirty) {
    notes.push("the code checked is the baseline commit itself, with no changes: this shows the cases repeat, "
      + "nothing more");
  }
  const checked = o.rev
    ? `commit ${short(head)}`
    : `working tree at ${short(head)}${dirty ? " with uncommitted changes" : ""}`;
  const different = rows.filter((r) => r.diffs.length);
  if (o.json) {
    console.log(JSON.stringify({
      tool: "golden", checkout: root, checked, against: baseline.commit,
      cases: rows.length, different: different.length, notes, rows,
    }, null, 1));
  } else {
    console.log(`golden: ${rows.length} case(s), ${checked} of ${root}, against ${short(baseline.commit)}`);
    for (const r of different) {
      console.log(`  DIFFERENT  ${r.name}`);
      for (const d of r.diffs) console.log(`      ${d}`);
    }
    for (const note of notes) console.log(`  note: ${note}`);
    console.log(different.length ? `${different.length} of ${rows.length} differ.` : `All ${rows.length} the same.`);
  }
  return different.length ? 1 : 0;
}

export async function main(argv) {
  const o = parseArgs(argv, SPEC);
  if (o.help) { console.log(USAGE); return 0; }
  const [command, casesArg, ...extra] = o._;
  const valid = ["capture", "check"].includes(command) && casesArg && !extra.length;
  check(valid, "Name capture or check, and one cases file.");
  const named = path.resolve(casesArg);
  let casesFile = named;
  try { casesFile = path.join(fs.realpathSync(path.dirname(named)), path.basename(named)); } catch { /* reported below */ }
  check(!casesFile.endsWith(".golden.json"), "Name the cases file, not the baseline.");
  const spec = readCases(casesFile);
  check(!o.only || spec.cases.some((c) => c.name === o.only), `There is no case named ${o.only}.`);
  // The code tested is the checkout the command runs in (or --root), wherever the cases file is kept.
  const root = findRoot(o, casesFile);
  const baselineFile = casesFile.replace(/(\.json)?$/, ".golden.json");
  if (command === "capture") return capture(o, spec, casesFile, baselineFile, root);
  return compareRun(o, spec, casesFile, baselineFile, root);
}

if (invokedDirectly(import.meta.url)) {
  main(process.argv.slice(2)).then(
    (code) => { process.exitCode = code; },
    (error) => {
      if (error instanceof UsageError) console.error(error.message);
      else console.error(`golden failed: ${error.stack || error}\nNo valid comparison.`);
      process.exitCode = 2;
    },
  );
}
