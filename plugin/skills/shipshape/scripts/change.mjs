#!/usr/bin/env node
// Summarises a change from git: what it touches by risk area, how big it is, whether tests moved
// with the code, and what in it should stop a release. Reads only; never changes the repository.
import { statSync } from 'node:fs';
import { join } from 'node:path';
import { UsageError, parseArgs, runCli, finding, plural, bytes, daysAgo, age } from './lib/cli.mjs';
import { git, gitLine, resolveRepo, defaultBranchInfo, sha, DiffWalker } from './lib/git.mjs';
import { findSecrets, fingerprint } from './lib/secrets.mjs';

const USAGE = `Usage: node change.mjs [--repo DIR] [--base REF] [--head REF] [--worktree]
                       [--large-lines 500] [--large-files 30] [--json]

Compares HEAD (or --head) with the point where it left the base branch.
  --base REF       Branch the change will merge into. Default: origin's default branch, then main or master.
  --worktree       Include uncommitted edits to tracked files (compare the working tree, not HEAD).
  --large-lines N  Changed lines, outside generated files, above which the change is called large.
  --large-files N  Changed files, outside generated files, above which the change is called large.
Offline. Reads git only. Exit 0 when it ran, 2 on bad input.`;

const LOCKFILES = new Set(['package-lock.json', 'npm-shrinkwrap.json', 'yarn.lock', 'pnpm-lock.yaml', 'bun.lockb', 'bun.lock', 'cargo.lock', 'poetry.lock', 'uv.lock', 'pipfile.lock', 'gemfile.lock', 'composer.lock', 'go.sum', 'packages.lock.json', 'package.resolved', 'podfile.lock', 'flake.lock']);
const MANIFESTS = new Set(['package.json', 'pyproject.toml', 'pipfile', 'cargo.toml', 'go.mod', 'gemfile', 'composer.json', 'pom.xml', 'build.gradle', 'build.gradle.kts', 'package.swift', 'podfile', 'setup.py', 'setup.cfg']);
const CODE_EXT = /\.(?:[cm]?[jt]sx?|py|rb|go|rs|java|kt|kts|swift|php|cs|c|cc|cpp|h|hpp|m|mm|scala|ex|exs|vue|svelte|astro|dart|lua|pl|sh)$/;
const AUTH = new Set(['auth', 'authn', 'authz', 'authentication', 'authorization', 'authorisation', 'login', 'logout', 'signin', 'signup', 'session', 'sessions', 'oauth', 'oidc', 'sso', 'saml', 'jwt', 'password', 'passwords', 'permission', 'permissions', 'rbac', 'acl', 'role', 'roles', 'middleware', 'csrf', 'cors', 'mfa', 'totp', 'passkey', 'passkeys', 'credential', 'credentials', 'guard', 'guards', 'policy', 'policies']);
const PAY = new Set(['payment', 'payments', 'billing', 'stripe', 'paddle', 'checkout', 'invoice', 'invoices', 'subscription', 'subscriptions', 'pricing', 'price', 'prices', 'refund', 'refunds', 'paypal', 'braintree', 'plaid', 'ledger', 'payout', 'payouts', 'tax', 'taxes', 'coupon', 'coupons', 'discount', 'discounts', 'charge', 'charges', 'wallet']);

export const AREAS = {
  migrations: 'Database schema and migrations',
  auth: 'Sign-in, sessions and permissions',
  payments: 'Payments and pricing',
  config: 'Configuration, infrastructure and deploy',
  dependencies: 'Dependency manifests and lockfiles',
  interface: 'Public interface (API routes, schemas)',
  generated: 'Generated or vendored files',
  tests: 'Tests',
  docs: 'Documentation',
  code: 'Other source code',
  other: 'Other files',
};

const words = (path) => path.replace(/([a-z0-9])([A-Z])/g, '$1 $2').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);

// A made-up key is ordinary in a test, a fixture or an example, and a finding anywhere else.
export const isSampleFile = (path) => classify(path).isTest || /(^|\/)(fixtures?|examples?|samples?|testdata|mocks?)\//i.test(path);

// Sorts one path into every area it belongs to. Path names only: the content is not read here.
export function classify(path) {
  const p = path.toLowerCase();
  const name = p.slice(p.lastIndexOf('/') + 1);
  const areas = new Set();
  const lock = LOCKFILES.has(name);
  if (lock || /(^|\/)(dist|build|out|\.next|coverage|vendor|node_modules|__generated__|generated|gen)\//.test(p)
    || /\.min\.(js|css)$|\.map$|\.snap$|\.(pb|generated|gen)\.[a-z0-9]+$|_pb2(_grpc)?\.py$|\.g\.dart$/.test(p)) areas.add('generated');
  if (lock || MANIFESTS.has(name) || /^requirements[^/]*\.txt$/.test(name) || /\.csproj$/.test(name)) areas.add('dependencies');
  const test = /(^|\/)(tests?|__tests__|specs?|e2e|cypress|playwright|__mocks__|fixtures)\//.test(p)
    || /\.(test|spec|e2e)\.[a-z0-9]+$|_test\.(go|py|rb|exs?)$|(^|\/)test_[^/]+\.py$/.test(p) || /Tests?\.(swift|java|kt|cs)$/.test(path);
  if (test) areas.add('tests');
  if (/\.(md|mdx|rst|adoc)$/.test(p) || /(^|\/)docs?\//.test(p) || /^(license|licence|copying|changelog|authors|notice)(\.|$)/.test(name)) areas.add('docs');
  if (/(^|\/)(migrations?|migrate|alembic|drizzle|flyway|liquibase)\//.test(p) || /schema\.prisma$|(^|\/)db\/(schema\.rb|structure\.sql)$/.test(p) || (/\.sql$/.test(p) && !test)) areas.add('migrations');
  if (/^\.env(\.|$)/.test(name) || /^(dockerfile|docker-compose[^/]*\.ya?ml|compose\.ya?ml|vercel\.json|netlify\.toml|fly\.toml|render\.ya?ml|procfile|app\.ya?ml|serverless\.ya?ml|wrangler\.(toml|jsonc?)|firebase\.json|tsconfig[^/]*\.json|\.npmrc|\.nvmrc|\.node-version|\.tool-versions)$/.test(name)
    || /\.tf(vars)?$|\.gitlab-ci\.yml$/.test(p) || /(^|\/)(k8s|kubernetes|helm|terraform|infra|infrastructure|deploy|deployment|\.github\/workflows|\.circleci|config)\//.test(p)
    || /(^|\/)[^/]+\.config\.[cm]?[jt]s$/.test(p)) areas.add('config');
  if (/(^|\/)(api|routes?|controllers?|handlers?|graphql|openapi|proto|rpc)\//.test(p) || /\.(proto|graphql|gql)$|(^|\/)(openapi|swagger)[^/]*\.(ya?ml|json)$/.test(p)) areas.add('interface');
  if (!areas.has('generated') && !areas.has('docs')) {
    const w = words(path);
    if (w.some((x) => AUTH.has(x))) areas.add('auth');
    if (w.some((x) => PAY.has(x))) areas.add('payments');
  }
  const isCode = CODE_EXT.test(p) && !areas.has('generated') && !areas.has('tests') && !areas.has('docs');
  if (areas.size === 0) areas.add(isCode ? 'code' : 'other');
  return { areas: [...areas], isCode, isTest: test, isGenerated: areas.has('generated') };
}

const DESTRUCTIVE_SQL = [
  [/\bdrop\s+(table|column|index|schema|database|constraint|type)\b/i, 'removes a table, column or constraint'],
  [/\btruncate\b/i, 'empties a table'],
  [/\bdelete\s+from\b/i, 'deletes rows'],
  [/\balter\s+table\b.*\brename\b|\brename\s+(column|to)\b/i, 'renames something old code may still use'],
  [/\balter\s+(table\b.*\balter\s+)?column\b.*\b(type|set\s+data\s+type)\b/i, 'changes a column type'],
  [/\badd\s+column\b(?!.*\bdefault\b).*\bnot\s+null\b|\bset\s+not\s+null\b/i, 'requires a value on every existing row'],
  [/\.(dropTable|dropColumn|dropIndex|renameColumn|renameTable|removeColumn|remove_column|drop_table|rename_column)\b/, 'removes or renames through the migration tool'],
];
const FOCUSED_TEST = /\b(?:describe|context|it|test)(?:\.concurrent)?\.only\s*(?:\(|`|\.(?:each|failing)\b)|\b(?:fdescribe|fit)\s*\(/;
const SKIPPED_TEST = /\b(?:describe|context|it|test)\.skip\s*\(|\b(?:xdescribe|xit|xtest)\s*\(|@pytest\.mark\.skip|@unittest\.skip|\bt\.Skip\(|#\[ignore\]|@Disabled\b|@Ignore\b/;
const ENV_READ = [
  /\bprocess\.env\.([A-Z][A-Z0-9_]{2,})\b/g, /\bprocess\.env\[\s*['"]([A-Z][A-Z0-9_]{2,})['"]\s*\]/g, /\bimport\.meta\.env\.([A-Z][A-Z0-9_]{2,})\b/g,
  /\bos\.environ(?:\.get)?\s*[[(]\s*['"]([A-Z][A-Z0-9_]{2,})['"]/g, /\bos\.getenv\(\s*['"]([A-Z][A-Z0-9_]{2,})['"]/g,
  /\bENV\[\s*['"]([A-Z][A-Z0-9_]{2,})['"]\s*\]/g, /\bENV\.fetch\(\s*['"]([A-Z][A-Z0-9_]{2,})['"]/g,
  /\bos\.Getenv\(\s*"([A-Z][A-Z0-9_]{2,})"/g, /\benv::var\(\s*"([A-Z][A-Z0-9_]{2,})"/g, /\bDeno\.env\.get\(\s*['"]([A-Z][A-Z0-9_]{2,})['"]/g,
];

function parseNumstat(text) {
  const parts = text.split('\0');
  const rows = [];
  for (let i = 0; i < parts.length; i++) {
    const m = /^(-|\d+)\t(-|\d+)\t(.*)$/s.exec(parts[i]);
    if (!m) continue;
    let path = m[3];
    let from = null;
    if (path === '') { from = parts[++i]; path = parts[++i]; }
    rows.push({ path, from, added: m[1] === '-' ? 0 : Number(m[1]), deleted: m[2] === '-' ? 0 : Number(m[2]), binary: m[1] === '-' });
  }
  return rows;
}

function parseNameStatus(text) {
  const parts = text.split('\0');
  const status = new Map();
  for (let i = 0; i < parts.length - 1; i++) {
    const code = parts[i];
    if (!/^[A-Z]\d*$/.test(code)) continue;
    if (code[0] === 'R' || code[0] === 'C') { i += 2; status.set(parts[i], code[0]); } else status.set(parts[++i], code[0]);
  }
  return status;
}

async function main(argv) {
  const opt = parseArgs(argv, { repo: 'string', base: 'string', head: 'string', worktree: 'boolean', 'large-lines': 'number', 'large-files': 'number', json: 'boolean' });
  if (opt._.length) throw new UsageError(`Unexpected argument "${opt._[0]}". Use --repo, --base or --head.`);
  const repo = resolveRepo(opt.repo || process.cwd());
  const largeLines = opt['large-lines'] ?? 500;
  const largeFiles = opt['large-files'] ?? 30;
  if (opt.worktree && opt.head) throw new UsageError('--worktree compares the working tree, so it cannot be combined with --head.');

  const headRef = opt.head || 'HEAD';
  const headSha = sha(repo, headRef);
  if (!headSha) throw new UsageError(`Cannot find the commit "${headRef}". The repository may have no commits yet.`);
  const found = opt.base ? { ref: opt.base, note: null } : defaultBranchInfo(repo);
  const baseRef = found.ref;
  if (!baseRef) throw new UsageError('Cannot tell which branch this merges into. Pass --base, for example --base main.');
  const baseSha = sha(repo, baseRef);
  if (!baseSha) throw new UsageError(`Cannot find the base "${baseRef}".`);
  const mergeBase = gitLine(repo, ['merge-base', baseSha, headSha]);
  if (!mergeBase) throw new UsageError(`"${baseRef}" and "${headRef}" share no history, so there is nothing to compare.`);

  const range = opt.worktree ? [mergeBase] : [mergeBase, headSha];
  const diffFlags = ['--no-ext-diff', '--no-textconv', '-M'];
  const rows = parseNumstat(git(repo, ['diff', '--numstat', '-z', ...diffFlags, ...range]));
  const status = parseNameStatus(git(repo, ['diff', '--name-status', '-z', ...diffFlags, ...range]));
  const files = rows.map((r) => ({ ...r, status: status.get(r.path) || 'M', ...classify(r.path) }));
  const byPath = new Map(files.map((f) => [f.path, f]));

  // One pass over the added and removed lines.
  const secrets = new Map();
  const conflicts = []; const focused = []; const skipped = []; const debuggers = []; const sql = [];
  const envAdded = new Map(); const envRemoved = new Set();
  let manifestDepLines = false;
  const walker = new DiffWalker({
    onAdded(line, lineNo, path) {
      const f = byPath.get(path);
      if (!f) return;
      const where = `${path}:${lineNo}`;
      if (!f.areas.includes('dependencies') || !f.isGenerated) {
        for (const hit of findSecrets(line)) {
          const key = `${hit.rule}:${fingerprint(hit.value)}`;
          const inTest = isSampleFile(path);
          // The same value in a test and in the source is a source problem, whichever file the diff lists first.
          if (!secrets.has(key) || (secrets.get(key).inTest && !inTest)) secrets.set(key, { ...hit, where, inTest });
        }
      }
      if (/^(<{7}|>{7})( |$)/.test(line)) conflicts.push(where);
      if (f.isGenerated) return;
      // Only in test files (and Rust sources, which hold their tests inline): elsewhere the same text is a string or a comment.
      if (f.isTest || /\.rs$/.test(path)) {
        if (FOCUSED_TEST.test(line)) focused.push(where);
        else if (SKIPPED_TEST.test(line)) skipped.push(where);
      }
      if (/^\s*debugger;?\s*$/.test(line) || /^\s*(?:import pdb; ?)?pdb\.set_trace\(\)|^\s*breakpoint\(\)\s*$|^\s*binding\.pry\s*$/.test(line)) debuggers.push(where);
      if (f.areas.includes('migrations')) {
        for (const [re, what] of DESTRUCTIVE_SQL) if (re.test(line)) { sql.push(`${where} ${what}: ${line.trim().slice(0, 110)}`); break; }
      }
      // Settings read by tests are not production settings.
      if (f.isCode) for (const re of ENV_READ) for (const m of line.matchAll(re)) if (!envAdded.has(m[1])) envAdded.set(m[1], where);
      if (path.endsWith('package.json') && /^\s*"[^"]+":\s*"(?:[\^~<>=]*\d|\*|latest|git|http|file:|npm:|workspace:)/.test(line) && !/^\s*"(version|node|npm)"/.test(line)) manifestDepLines = true;
    },
    onRemoved(line, path) {
      const f = byPath.get(path);
      if (!f || f.isGenerated) return;
      for (const re of ENV_READ) for (const m of line.matchAll(re)) envRemoved.add(m[1]);
      if (path.endsWith('package.json') && /^\s*"[^"]+":\s*"(?:[\^~<>=]*\d|\*|latest)/.test(line) && !/^\s*"(version|node|npm)"/.test(line)) manifestDepLines = true;
    },
  });
  for (const line of git(repo, ['diff', '-U0', '--no-color', ...diffFlags, ...range]).split('\n')) walker.feed(line);

  // A setting is new when the change reads it and nothing at the branch point mentions it.
  const newEnv = [];
  const baseFiles = envAdded.size ? git(repo, ['ls-tree', '-r', '--name-only', '-z', mergeBase]).split('\0').filter(Boolean) : [];
  let envUnchecked = 0;
  if (envAdded.size) {
    const candidates = [...envAdded.keys()].filter((n) => !envRemoved.has(n));
    const textFiles = baseFiles.filter((p) => !classify(p).isGenerated && !/\.(png|jpe?g|gif|webp|ico|pdf|zip|gz|woff2?|ttf|mp4|mov)$/i.test(p));
    if (textFiles.length > 4000) envUnchecked = candidates.length;
    else {
      const remaining = new Set(candidates);
      const input = textFiles.map((p) => `${mergeBase}:${p}`).join('\n');
      const blobs = textFiles.length ? git(repo, ['cat-file', '--batch'], { input }) : '';
      for (const n of candidates) if (new RegExp(`\\b${n}\\b`).test(blobs)) remaining.delete(n);
      for (const n of remaining) newEnv.push(`${n} (first read at ${envAdded.get(n)})`);
    }
  }

  const real = files.filter((f) => !f.isGenerated);
  const totals = {
    files: files.length, added: files.reduce((s, f) => s + f.added, 0), deleted: files.reduce((s, f) => s + f.deleted, 0),
    filesOutsideGenerated: real.length, addedOutsideGenerated: real.reduce((s, f) => s + f.added, 0), deletedOutsideGenerated: real.reduce((s, f) => s + f.deleted, 0),
  };
  const commits = opt.worktree && mergeBase === headSha ? [] : git(repo, ['log', '--format=%h%x00%s', `${mergeBase}..${headSha}`]).split('\n').filter(Boolean).map((l) => { const [id, subject] = l.split('\0'); return { id, subject }; });
  const behind = Number(gitLine(repo, ['rev-list', '--count', `${headSha}..${baseSha}`]) || 0);
  const dirty = git(repo, ['status', '--porcelain=v1', '-z', '--untracked-files=all']).split('\0').filter(Boolean);
  const untracked = dirty.filter((l) => l.startsWith('??')).length;
  const modified = dirty.length - untracked;

  const findings = [];
  const add = (...a) => finding(findings, ...a);
  const list = (pred) => files.filter(pred).map((f) => `${f.path} (+${f.added} -${f.deleted}${f.status === 'A' ? ', new' : f.status === 'D' ? ', deleted' : f.status === 'R' ? `, renamed from ${f.from}` : ''})`);

  if (files.length === 0) {
    add('info', 'nothing-changed', opt.worktree ? 'No difference between the working tree and the branch point.' : `${headRef} has no commits that ${baseRef} lacks.`,
      modified || untracked ? `There are ${plural(modified, 'uncommitted change')} and ${plural(untracked, 'untracked file')} in the working tree${opt.worktree ? '' : '; run again with --worktree to include edits to tracked files'}.` : null);
  }
  const realSecrets = [...secrets.values()].filter((x) => !x.inTest);
  const testSecrets = [...secrets.values()].filter((x) => x.inTest);
  const secretLine = (x) => `${x.where} ${x.name}${x.certain ? '' : ' (possible)'}: ${x.shown}`;
  if (realSecrets.length) {
    add('high', 'secret-added', `${plural(realSecrets.length, 'added line')} contain${realSecrets.length === 1 ? 's' : ''} something shaped like a credential`,
      'Once pushed, treat each as exposed: revoke or rotate it, and take it out of the commit before the branch leaves this machine.', realSecrets.map(secretLine));
  }
  if (testSecrets.length) {
    add('medium', 'secret-in-tests', `${plural(testSecrets.length, 'credential-shaped value')} added in test or fixture files`,
      'Made-up examples are common there. Confirm each is fake; a real key in a test is as exposed as anywhere else.', testSecrets.map(secretLine));
  }
  if (conflicts.length) add('high', 'conflict-markers', 'Unresolved merge conflict markers were added', null, conflicts);
  if (focused.length) add('high', 'focused-test', 'A test is marked to run alone', 'A focused test makes the runner skip every other test in the file or suite, so a green run proves little.', focused);
  const migrationFiles = files.filter((f) => f.areas.includes('migrations'));
  const editedMigrations = migrationFiles.filter((f) => f.status === 'M' && (f.added > 0 || f.deleted > 0) && !/schema\.(prisma|rb)$|structure\.sql$/.test(f.path));
  if (editedMigrations.length) {
    add('high', 'migration-edited', 'A migration that already existed on the base was edited',
      'Databases that already ran the old version will not run it again, so they end up different from new ones. A new migration is the usual fix.', editedMigrations.map((f) => `${f.path} (+${f.added} -${f.deleted})`));
  }
  if (sql.length) add('high', 'destructive-schema', 'Schema changes that remove, rename or tighten existing data', 'These cannot be undone by reverting the code, and the old version of the app may still be running when they apply.', sql);

  for (const area of ['migrations', 'auth', 'payments', 'config', 'dependencies', 'interface']) {
    const inArea = list((f) => f.areas.includes(area) && (area === 'dependencies' || !f.isGenerated));
    if (inArea.length) add(area === 'dependencies' ? 'low' : 'medium', `area-${area}`, `Touches ${AREAS[area].toLowerCase()}: ${plural(inArea.length, 'file')}`, null, inArea);
  }
  if (newEnv.length) add('medium', 'new-settings', `Reads ${plural(newEnv.length, 'environment variable')} that nothing at the branch point mentions`, 'Each must be set wherever this runs before the change is live, or the new code will see it as missing.', newEnv);

  const code = files.filter((f) => f.isCode && f.status !== 'D');
  const tests = files.filter((f) => f.isTest);
  const testAdded = tests.reduce((s, f) => s + f.added, 0);
  const testDeleted = tests.reduce((s, f) => s + f.deleted, 0);
  if (code.length && tests.length === 0) add('medium', 'no-test-change', `${plural(code.length, 'source file')} changed and no test file changed`, 'Existing tests may still cover this. Nothing in the change itself shows the new behaviour being checked.', code.map((f) => f.path));
  const testsDeleted = tests.filter((f) => f.status === 'D');
  if (testsDeleted.length || (tests.length && testDeleted > testAdded)) {
    add('medium', 'tests-reduced', `Tests shrank: ${testDeleted} test ${testDeleted === 1 ? 'line' : 'lines'} removed, ${testAdded} added${testsDeleted.length ? `, ${plural(testsDeleted.length, 'test file')} deleted` : ''}`,
      'Removing a check is sometimes right. Say why in the pull request.', tests.map((f) => `${f.path} (+${f.added} -${f.deleted}${f.status === 'D' ? ', deleted' : ''})`));
  }
  if (skipped.length) add('medium', 'skipped-test', 'A test was switched off', null, skipped);
  if (debuggers.length) add('medium', 'debugger', 'A debugger stop was left in', null, debuggers);

  const manifestDirs = files.filter((f) => /(^|\/)package\.json$/.test(f.path) && f.status !== 'D').map((f) => f.path.slice(0, -'package.json'.length));
  const lockChanged = files.some((f) => LOCKFILES.has(f.path.slice(f.path.lastIndexOf('/') + 1).toLowerCase()));
  if (manifestDirs.length && manifestDepLines && !lockChanged) add('medium', 'manifest-without-lockfile', 'package.json dependency lines changed and no lockfile changed', 'A clean install on the server may resolve different versions from the ones tested, or fail if it requires the two to match.');

  if (totals.filesOutsideGenerated > largeFiles || totals.addedOutsideGenerated + totals.deletedOutsideGenerated > largeLines) {
    add('medium', 'large-change', `Large change: ${plural(totals.filesOutsideGenerated, 'file')}, ${totals.addedOutsideGenerated + totals.deletedOutsideGenerated} changed lines outside generated files`,
      `Over the limit set here (${largeFiles} files or ${largeLines} lines; a convention, change it with --large-files and --large-lines). Larger changes are harder to check and harder to undo in part.`);
  }
  const bigBinaries = [];
  for (const f of files.filter((x) => x.binary && x.status !== 'D')) {
    let size = null;
    if (opt.worktree) { try { size = statSync(join(repo, f.path)).size; } catch { size = null; } } else size = Number(gitLine(repo, ['cat-file', '-s', `${headSha}:${f.path}`]) || 0);
    if (size !== null && size >= 1048576) bigBinaries.push(`${f.path} (${bytes(size)})`);
  }
  if (bigBinaries.length) add('medium', 'large-binary', 'Adds binary files of 1 MiB or more', 'A file stays in git history after it is deleted, so the repository never gets smaller again.', bigBinaries);
  if (!opt.worktree && (modified || untracked)) {
    const left = [modified ? plural(modified, 'uncommitted change') : null, untracked ? plural(untracked, 'untracked file') : null].filter(Boolean).join(' and ');
    add('medium', 'uncommitted', `${left} ${modified + untracked === 1 ? 'is' : 'are'} not part of this summary`,
      'What was tested locally included them; what ships will not, unless they are committed.', dirty.slice(0, 40).map((l) => `${l.slice(0, 2).trim()} ${l.slice(3)}`));
  } else if (opt.worktree && untracked) {
    add('medium', 'untracked', `${plural(untracked, 'untracked file')} ${untracked === 1 ? 'is' : 'are'} not in this summary`, 'git only compares files it tracks. Add them or ignore them.', dirty.filter((l) => l.startsWith('??')).slice(0, 40).map((l) => l.slice(3)));
  }
  if (behind > 0) add('low', 'base-moved', `${baseRef} has ${plural(behind, 'commit')} this branch does not include`, 'Anything tested on this branch was tested without them. The merged result is a combination nobody has run yet.');
  const untidy = commits.filter((c) => /^(fixup!|squash!|amend!|wip\b)/i.test(c.subject));
  if (untidy.length) add('low', 'unfinished-commits', `${plural(untidy.length, 'commit')} marked as work in progress or fixup`, null, untidy.map((c) => `${c.id} ${c.subject}`));
  const generated = list((f) => f.isGenerated);
  if (generated.length) add('info', 'generated', `${plural(generated.length, 'generated or vendored file')} changed (left out of the size count)`, null, generated);
  const rest = list((f) => f.areas.every((a) => ['code', 'other', 'tests', 'docs'].includes(a)));
  if (rest.length) add('info', 'other-files', `${plural(rest.length, 'other file')}: source, tests and documents outside the risk areas`, null, rest);
  if (envUnchecked) add('info', 'settings-unchecked', `Reads ${plural(envUnchecked, 'environment variable')} that could not be compared with the base`, 'The repository has too many files to search here.', [...envAdded.keys()]);

  const areaCounts = {};
  for (const f of files) for (const a of f.areas) areaCounts[a] = (areaCounts[a] || 0) + 1;
  const baseDate = Number(gitLine(repo, ['log', '-1', '--format=%ct', baseSha]) || 0);
  const summary = [
    `Comparing ${opt.worktree ? 'the working tree' : headRef} with ${baseRef} from the point they split (${mergeBase.slice(0, 9)}).${found.note ? ` Base: ${found.note}.` : ''}`,
    `${plural(totals.files, 'file')} changed, +${totals.added} -${totals.deleted}; outside generated files: ${plural(totals.filesOutsideGenerated, 'file')}, +${totals.addedOutsideGenerated} -${totals.deletedOutsideGenerated}. ${plural(commits.length, 'commit')}.`,
    `Source files changed: ${code.length}. Test files changed: ${tests.length} (+${testAdded} -${testDeleted}).`,
  ];
  // The report sorts by path. What a changed line does (a session id now read from the URL, say) is only found by reading it.
  const toRead = files.filter((f) => !f.isGenerated && f.status !== 'D' && f.areas.some((x) => ['auth', 'payments', 'migrations', 'config', 'interface'].includes(x))).map((f) => f.path);
  const notChecked = [
    'Whether any test was run, or passed. git does not record it; ask for the command and its output.',
    'What the code does when it runs. Areas are assigned from file paths, so a payments file with an unrelated name is not listed under payments.',
    ...(toRead.length ? [`What the changed lines in the risk areas do. Read the diff of each before giving a verdict: ${toRead.slice(0, 12).join(', ')}${toRead.length > 12 ? `, and ${toRead.length - 12} more` : ''}.`] : []),
    'Contents of untracked files, and of binary files.',
    `Whether ${baseRef} here matches the remote. Its newest commit is from ${age(daysAgo(baseDate))}; fetch first if that looks old.`,
  ];
  return {
    tool: 'Change summary', target: repo, summary, findings,
    facts: { base: baseRef, baseCommit: baseSha, mergeBase, head: opt.worktree ? 'working tree' : headRef, headCommit: headSha, totals, areas: areaCounts, commits, behindBase: behind, uncommitted: modified, untracked, files: files.map(({ path, from, status, added, deleted, binary, areas }) => ({ path, from, status, added, deleted, binary, areas })) },
    notChecked,
  };
}

if (process.argv[1]?.endsWith('change.mjs')) runCli(main, USAGE);
