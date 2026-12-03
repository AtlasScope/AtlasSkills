// Read-only access to git. Every call goes through a guard that refuses any subcommand
// able to change the repository, so the instruments cannot delete, push, merge or rewrite.
import { spawnSync, spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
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

export function assertReadOnly(args) {
  const [sub, ...rest] = args;
  const ok = READ_ONLY[sub];
  if (!ok || !ok(rest)) throw new Error(`Refused: "git ${args.slice(0, 2).join(' ')}" is not on the read-only list.`);
  if (rest.some((a) => a === '--output' || a.startsWith('--output='))) throw new Error('Refused: --output would write a file.');
}

function command(repo, args) {
  assertReadOnly(args);
  // No pager, no optional index refresh, no repository-configured file watcher, raw path names.
  const base = ['--no-pager', '--no-optional-locks', '-c', 'core.fsmonitor=false', '-c', 'core.quotepath=false', '-C', repo];
  const env = { ...process.env, GIT_OPTIONAL_LOCKS: '0', GIT_TERMINAL_PROMPT: '0', LC_ALL: 'C', GIT_PAGER: 'cat' };
  return { argv: [...base, ...args], env };
}

// Returns stdout, or null when git exits non-zero and allowFail is set.
export function git(repo, args, opts = {}) {
  const { argv, env } = command(repo, args);
  const r = spawnSync('git', argv, { env, encoding: 'utf8', maxBuffer: 1024 * 1024 * 1024, input: opts.input });
  if (r.error) {
    if (r.error.code === 'ENOENT') throw new UsageError('git is not installed or not on the PATH.');
    throw r.error;
  }
  if (r.status !== 0) {
    if (opts.allowFail) return null;
    throw new Error(`git ${args.join(' ')} failed: ${(r.stderr || '').trim()}`);
  }
  return r.stdout;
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

// The branch other work is measured against: what origin says is its default, then the usual names.
export function defaultBranch(repo) {
  const head = gitLine(repo, ['symbolic-ref', '-q', '--short', 'refs/remotes/origin/HEAD']);
  if (head) return head;
  for (const ref of ['origin/main', 'origin/master', 'main', 'master']) {
    if (gitOk(repo, ['rev-parse', '-q', '--verify', `${ref}^{commit}`])) return ref;
  }
  return null;
}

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
