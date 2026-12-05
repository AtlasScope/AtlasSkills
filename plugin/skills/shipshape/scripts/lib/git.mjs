// Read-only access to git. Every call goes through a guard that refuses any subcommand
// able to change the repository, so the instruments cannot delete, push, merge or rewrite.
import { spawnSync, spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { UsageError } from './cli.mjs';

const only = (...first) => (args) => first.includes(args[0]);
const READ_ONLY = {
  'rev-parse': () => true,
  'merge-base': () => true,
  diff: () => true,
  log: () => true,
  'rev-list': () => true,
  'for-each-ref': () => true,
  status: () => true,
  'ls-files': () => true,
  'ls-tree': () => true,
  'cat-file': () => true,
  'count-objects': () => true,
  'check-ignore': () => true,
  cherry: () => true,
  describe: () => true,
  // Reading a symbolic ref takes one name; two names would set it.
  'symbolic-ref': (args) => args.filter((a) => !a.startsWith('-')).length === 1 && !args.includes('-d') && !args.includes('--delete'),
  worktree: only('list'),
  stash: only('list'),
  config: only('--get'),
  remote: only('get-url'),
};

// `scratch` is a throwaway object folder. Only merge-tree needs one: it writes the merged tree as
// objects, and with a scratch folder those land there instead of in the repository.
export function assertReadOnly(args, scratch = null) {
  const [sub, ...rest] = args;
  if (sub === 'merge-tree') {
    if (!scratch || !rest.includes('--write-tree')) throw new Error('Refused: merge-tree runs only with --write-tree and a scratch object folder.');
  } else {
    const ok = READ_ONLY[sub];
    if (!ok || !ok(rest)) throw new Error(`Refused: "git ${args.slice(0, 2).join(' ')}" is not on the read-only list.`);
  }
  if (rest.some((a) => a === '--output' || a.startsWith('--output='))) throw new Error('Refused: --output would write a file.');
}

function command(repo, args, scratch = null) {
  assertReadOnly(args, scratch);
  // No pager, no optional index refresh, no repository-configured file watcher, raw path names.
  const base = ['--no-pager', '--no-optional-locks', '-c', 'core.fsmonitor=false', '-c', 'core.quotepath=false', '-C', repo];
  const env = { ...process.env, GIT_OPTIONAL_LOCKS: '0', GIT_TERMINAL_PROMPT: '0', LC_ALL: 'C', GIT_PAGER: 'cat' };
  if (scratch) Object.assign(env, { GIT_OBJECT_DIRECTORY: scratch.objects, GIT_ALTERNATE_OBJECT_DIRECTORIES: scratch.alternate });
  return { argv: [...base, ...args], env };
}

// Returns stdout, or null when git exits non-zero and allowFail is set. Exit codes in opts.okCodes
// also return stdout (merge-tree exits 1 when it finds conflicts).
export function git(repo, args, opts = {}) {
  const { argv, env } = command(repo, args, opts.scratch);
  const r = spawnSync('git', argv, { env, encoding: 'utf8', maxBuffer: 1024 * 1024 * 1024, input: opts.input });
  if (r.error) {
    if (r.error.code === 'ENOENT') throw new UsageError('git is not installed or not on the PATH.');
    throw r.error;
  }
  if (r.status !== 0 && !(opts.okCodes || []).includes(r.status)) {
    if (opts.allowFail) return null;
    throw new Error(`git ${args.join(' ')} failed: ${(r.stderr || '').trim()}`);
  }
  return r.stdout;
}

// A trial three-way merge with nothing written to the repository: merge-tree's objects go to a
// temporary folder, which is deleted afterwards. Returns the conflicted paths, or null when this
// git cannot do it (merge-tree --write-tree --merge-base needs git 2.40).
export function trialMerge(repo, { base, ours, theirs }) {
  const objects = mkdtempSync(join(tmpdir(), 'shipshape-objects-'));
  try {
    const alternate = gitLine(repo, ['rev-parse', '--path-format=absolute', '--git-path', 'objects']);
    const out = git(repo, ['merge-tree', '--write-tree', '--name-only', '--no-messages', `--merge-base=${base}`, ours, theirs],
      { scratch: { objects, alternate }, okCodes: [1], allowFail: true });
    return out === null ? null : [...new Set(out.split('\n').slice(1).filter(Boolean))];
  } finally { rmSync(objects, { recursive: true, force: true }); }
}

export const gitOk = (repo, args) => git(repo, args, { allowFail: true }) !== null;
export const gitLine = (repo, args) => { const out = git(repo, args, { allowFail: true }); return out === null ? null : out.trim(); };

// Streams stdout one line at a time, for output too large to hold.
export function gitLines(repo, args, onLine) {
  const { argv, env } = command(repo, args);
  return new Promise((resolve, reject) => {
    const child = spawn('git', argv, { env, stdio: ['ignore', 'pipe', 'ignore'] });
    const rl = createInterface({ input: child.stdout, crlfDelay: Infinity });
    rl.on('line', onLine);
    child.on('error', reject);
    child.on('close', (code) => { rl.close(); resolve(code); });
  });
}

export function resolveRepo(dir) {
  const top = git(dir, ['rev-parse', '--show-toplevel'], { allowFail: true });
  if (top === null) throw new UsageError(`${dir} is not inside a git repository (or does not exist).`);
  return top.trim();
}

// The branch other work is measured against, and how it was found. `note` is set when the usual
// answer (origin/HEAD) could not be used, so reports can say which fallback was taken.
// origin/HEAD is only a record made at clone time: it goes stale after a default-branch rename, and
// for a clone of a local folder it names whatever that folder had checked out.
export function defaultBranchInfo(repo) {
  const exists = (ref) => gitOk(repo, ['rev-parse', '-q', '--verify', `${ref}^{commit}`]);
  const url = gitLine(repo, ['remote', 'get-url', 'origin']) || '';
  const localOrigin = Boolean(url) && !/^[a-z][a-z0-9+.-]*:\/\/|^[^/\\\s]+@[^/\\\s]+:/i.test(url);
  const head = gitLine(repo, ['symbolic-ref', '-q', '--short', 'refs/remotes/origin/HEAD']);
  const headOk = Boolean(head) && exists(head);
  if (headOk && !localOrigin) return { ref: head, note: null };
  const named = ['origin/main', 'origin/master'].find(exists);
  if (headOk && localOrigin && (!named || head === named)) return { ref: head, note: null };
  const why = !head ? 'origin/HEAD is not set' : !headOk ? `origin/HEAD names ${head}, which does not exist` : 'origin is a local folder, so its HEAD says little';
  if (named) return { ref: named, note: `${why}, so ${named} was used as the default branch` };
  if (headOk) return { ref: head, note: null };
  const local = ['main', 'master'].find(exists);
  if (local) return { ref: local, note: `${why} and there is no origin/main or origin/master, so local ${local} was used as the default branch` };
  const current = gitLine(repo, ['symbolic-ref', '-q', '--short', 'HEAD']);
  if (current && exists(current)) return { ref: current, note: `${why} and there is no main or master, so the current branch ${current} was used as the default branch` };
  return { ref: null, note: null };
}
export const defaultBranch = (repo) => defaultBranchInfo(repo).ref;

export const sha = (repo, ref) => gitLine(repo, ['rev-parse', '-q', '--verify', `${ref}^{commit}`]);

// Walks unified diff text (from `git diff` or `git log -p`). Counts hunk lines, so content
// that happens to start with "+++" or "---" is not mistaken for a file header.
export class DiffWalker {
  constructor({ onFile, onAdded, onRemoved }) {
    this.onFile = onFile || (() => {});
    this.onAdded = onAdded || (() => {});
    this.onRemoved = onRemoved || (() => {});
    this.left = 0; this.right = 0; this.path = null; this.lineNo = 0;
  }
  feed(line) {
    if (this.left > 0 || this.right > 0) {
      const c = line[0];
      if (c === '+' && this.right > 0) { this.right--; this.onAdded(line.slice(1), this.lineNo++, this.path); return; }
      if (c === '-' && this.left > 0) { this.left--; this.onRemoved(line.slice(1), this.path); return; }
      if (c === ' ') { this.left--; this.right--; this.lineNo++; return; }
      if (c === '\\') return;
      this.left = 0; this.right = 0;
    }
    if (line.startsWith('diff --git ')) { this.path = null; return; }
    if (line.startsWith('+++ ')) {
      const p = line.slice(4);
      this.path = p === '/dev/null' ? null : p.replace(/^b\//, '').replace(/\t$/, '');
      if (this.path) this.onFile(this.path);
      return;
    }
    const m = /^@@ -\d+(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/.exec(line);
    if (m) {
      this.left = m[1] === undefined ? 1 : Number(m[1]);
      this.right = m[3] === undefined ? 1 : Number(m[3]);
      this.lineNo = Number(m[2]);
    }
  }
}
