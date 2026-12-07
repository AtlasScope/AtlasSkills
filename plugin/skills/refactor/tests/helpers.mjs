// A throwaway Git repository and a runner for the refactor instruments. Nothing here touches a real project.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const script = (name) => fileURLToPath(new URL(`../scripts/${name}`, import.meta.url));

// No personal or system Git configuration, and no repository override a hook might have left in the environment.
export const ENV = Object.fromEntries(Object.entries({ ...process.env, GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_NOSYSTEM: "1", GIT_TERMINAL_PROMPT: "0", LC_ALL: "C" })
  .filter(([name]) => !/^GIT_(DIR|WORK_TREE|INDEX_FILE|OBJECT_DIRECTORY|COMMON_DIR|PREFIX)$/.test(name)));
export const AUTHOR = { GIT_AUTHOR_NAME: "Test", GIT_AUTHOR_EMAIL: "test@example.invalid", GIT_COMMITTER_NAME: "Test", GIT_COMMITTER_EMAIL: "test@example.invalid" };

export function run(name, args, opts = {}) {
  const r = spawnSync(process.execPath, [script(name), ...args], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024, ...opts, env: { ...ENV, ...(opts.env || {}) } });
  return { code: r.status, out: r.stdout, err: r.stderr };
}

const made = [];
process.on("exit", () => { for (const dir of made) fs.rmSync(dir, { recursive: true, force: true }); });
/** A new temp folder in its real spelling, removed when the test process ends. */
export const tempDir = (tag = "refactor-test-") => {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), tag)));
  made.push(dir);
  return dir;
};

/** A repository with `write(file, text)`, `commit(message, daysAgo)`, `git(...args)` and its `dir`. */
export function makeRepo() {
  const dir = tempDir();
  const git = (...args) => {
    const r = spawnSync("git", args, { cwd: dir, encoding: "utf8", env: { ...ENV, ...AUTHOR } });
    if (r.status !== 0) throw new Error(`git ${args.join(" ")}: ${r.stderr}`);
    return r.stdout.trim();
  };
  git("init", "-q", "-b", "main");
  const write = (file, text) => { const full = path.join(dir, file); fs.mkdirSync(path.dirname(full), { recursive: true }); fs.writeFileSync(full, text); };
  const commit = (message, daysAgo = 1) => {
    const when = new Date(Date.now() - daysAgo * 86400000).toISOString();
    git("add", "-A");
    const r = spawnSync("git", ["commit", "-q", "--allow-empty", "-m", message], { cwd: dir, encoding: "utf8", env: { ...ENV, ...AUTHOR, GIT_AUTHOR_DATE: when, GIT_COMMITTER_DATE: when } });
    if (r.status !== 0) throw new Error(`git commit: ${r.stderr}`);
    return git("rev-parse", "HEAD");
  };
  return { dir, git, write, commit };
}

export const lines = (n, text = "x") => Array.from({ length: n }, (_, i) => `${text} ${i}`).join("\n") + "\n";
