// Reading a Git checkout for the refactor instruments. Nothing here writes to the repository.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import { fileURLToPath } from "node:url";

export class UsageError extends Error {}

// Variables that would point Git at another repository, index or object store than the one asked for.
// A Git hook, or a shell an agent inherited from one, can carry them.
const REPOSITORY_OVERRIDES = [
  "GIT_DIR", "GIT_WORK_TREE", "GIT_INDEX_FILE", "GIT_OBJECT_DIRECTORY",
  "GIT_ALTERNATE_OBJECT_DIRECTORIES", "GIT_COMMON_DIR", "GIT_NAMESPACE", "GIT_PREFIX",
];

function gitEnv() {
  const env = { ...process.env, LC_ALL: "C", GIT_TERMINAL_PROMPT: "0", GIT_OPTIONAL_LOCKS: "0" };
  for (const name of REPOSITORY_OVERRIDES) delete env[name];
  return env;
}

/**
 * Run git in `cwd`. Returns stdout as text, or null on failure when `allowFail` is set. `env` replaces the
 * caller's environment (the instruments pass a minimal one when working inside their own copies).
 */
export function git(cwd, args, { input, allowFail = false, env = gitEnv() } = {}) {
  const r = spawnSync("git", args, { cwd, input, encoding: "utf8", maxBuffer: 2 ** 31 - 1, env });
  if (r.error) throw new UsageError(`Could not run git: ${r.error.message}`);
  if (r.status !== 0) {
    if (allowFail) return null;
    const why = String(r.stderr || "").trim().split("\n")[0] || `exit ${r.status}`;
    throw new UsageError(`git ${args.slice(0, 3).join(" ")} failed: ${why}`);
  }
  return r.stdout;
}

/** The top of the checkout holding `start`, in its real spelling (macOS reaches /tmp through a symlink). */
export function repoRoot(start) {
  const out = git(start, ["rev-parse", "--show-toplevel"], { allowFail: true });
  if (!out) throw new UsageError(`${start} is not inside a Git checkout.`);
  try { return fs.realpathSync(out.trim()); } catch { return out.trim(); }
}

/** The full commit id `rev` names in `root`. */
export function revParse(root, rev) {
  if (rev.startsWith("-")) throw new UsageError(`There is no commit named ${rev}.`);
  const out = git(root, ["rev-parse", "--verify", "--quiet", `${rev}^{commit}`], { allowFail: true });
  if (!out) throw new UsageError(`There is no commit named ${rev}.`);
  return out.trim();
}

/** True when this file is the program Node was asked to run, including through a symlinked folder. */
export function invokedDirectly(metaUrl) {
  if (!process.argv[1]) return false;
  try { return fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(metaUrl)); } catch { return false; }
}

/**
 * Flags: --name value, --name=value, and bare --flag for booleans. Everything else is positional.
 * `spec` maps each flag name to "string" or "boolean".
 */
export function parseArgs(argv, spec) {
  const out = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--") { out._.push(...argv.slice(i + 1)); break; }
    if (!arg.startsWith("--")) { out._.push(arg); continue; }
    const eq = arg.indexOf("=");
    const name = eq === -1 ? arg.slice(2) : arg.slice(2, eq);
    const kind = spec[name];
    if (!kind) throw new UsageError(`Unknown option --${name}.`);
    if (kind === "boolean") { out[name] = true; continue; }
    const value = eq === -1 ? argv[++i] : arg.slice(eq + 1);
    const missing = value === undefined || (eq === -1 && value.startsWith("--"));
    if (missing) throw new UsageError(`Option --${name} needs a value.`);
    out[name] = value;
  }
  return out;
}
