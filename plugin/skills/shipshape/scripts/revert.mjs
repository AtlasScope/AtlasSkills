#!/usr/bin/env node
// What reverting one commit would touch on a branch: the files, the later commits that built on them,
// the files a revert would conflict in, and the migrations, versions, lockfiles and generated files
// that a plain revert gets wrong. The trial revert writes only to a temporary object folder; the
// repository, its working tree and its refs are never changed.
import { dirname } from 'node:path';
import { UsageError, parseArgs, runCli, finding, plural } from './lib/cli.mjs';
import { git, gitLine, gitOk, resolveRepo, sha, trialMerge, DiffWalker } from './lib/git.mjs';
import { classify } from './change.mjs';

const USAGE = `Usage: node revert.mjs COMMIT|#PR [--repo DIR] [--onto REF] [--json]

Reports what reverting COMMIT on --onto (default HEAD) would do, before anything is reverted.
  COMMIT  A commit id or ref, or #N for the squash or merge commit of pull request N
          (found by "(#N)" or "Merge pull request #N" in the messages on --onto).
  --onto  The branch the revert would be made on.
Offline. Reads git only; the trial revert writes to a temporary object folder that is deleted.
Exit 0 when it ran, 2 on bad input.`;

const VERSION_FILE = /\.(json|jsonc|toml|ya?ml)$|(^|\/)(version|version\.txt|VERSION)$/i;
const VERSION_LINE = /^\s*"?(?:version|__version__)"?\s*[:=]\s*["']?(\d+\.\d+[^"',\s]*)/i;

function findCommit(repo, target, onto) {
  const pr = /^#(\d+)$/.exec(target);
  if (!pr) {
    const c = sha(repo, target);
    if (!c) throw new UsageError(`Cannot find the commit "${target}".`);
    return c;
  }
  const n = pr[1];
  const out = git(repo, ['log', '--format=%H%x09%s', '-E', `--grep=\\(#${n}\\)$`, `--grep=^Merge pull request #${n}( |$)`, onto]);
  const hits = out.split('\n').filter(Boolean);
  if (hits.length === 0) throw new UsageError(`No commit on ${onto} mentions pull request #${n}. Give the commit id instead.`);
  if (hits.length > 1) throw new UsageError(`Several commits on ${onto} mention #${n}; give one id:\n${hits.map((h) => `  ${h.slice(0, 9)} ${h.split('\t')[1]}`).join('\n')}`);
  return hits[0].split('\t')[0];
}

function versionLine(text) {
  for (const line of text.split('\n')) { const m = VERSION_LINE.exec(line); if (m) return m[1]; }
  return null;
}

async function main(argv) {
  const opt = parseArgs(argv, { repo: 'string', onto: 'string', json: 'boolean' });
  if (opt._.length !== 1) throw new UsageError('Give one commit id, or #N for a pull request.');
  const repo = resolveRepo(opt.repo || process.cwd());
  const onto = opt.onto || 'HEAD';
  const ontoSha = sha(repo, onto);
  if (!ontoSha) throw new UsageError(`Cannot find "${onto}".`);
  const commit = findCommit(repo, opt._[0], onto);
  const [parentLine, subject] = gitLine(repo, ['log', '-1', '--format=%P%x09%s', commit]).split('\t');
  const parents = (parentLine || '').split(' ').filter(Boolean);
  if (parents.length === 0) throw new UsageError('That is the first commit in the repository; there is nothing before it to go back to.');
  const parent = parents[0];
  const short = commit.slice(0, 9);

  const findings = [];
  const notChecked = [
    'Whether the reverted code builds or its tests pass. Run the repository\'s own checks on the result.',
    'Code added later that uses what this commit added without touching its files. Search for the names it added.',
    'Any database, deployment or setting. A revert changes files only.',
  ];

  const onBranch = gitOk(repo, ['merge-base', '--is-ancestor', commit, ontoSha]);
  if (!onBranch) finding(findings, 'high', 'not-on-branch', `${short} is not on ${onto}`, 'Reverting it there would reverse a change the branch never had. Check the commit and the branch.');
  if (parents.length > 1) finding(findings, 'medium', 'merge-commit', `${short} is a merge commit`, `Revert it with -m 1 (the branch it was merged into). Merging the same branch again later brings nothing back until the revert is itself reverted.`);

  // Files the commit changed, against its first parent.
  const status = git(repo, ['diff', '--name-status', '--no-renames', '-z', parent, commit]).split('\0');
  const files = [];
  for (let i = 0; i + 1 < status.length; i += 2) if (status[i]) files.push({ status: status[i][0], path: status[i + 1], areas: classify(status[i + 1]).areas });
  const paths = files.map((f) => f.path);

  // Later commits on the branch that touched the same files.
  const since = Number(gitLine(repo, ['rev-list', '--count', `${commit}..${ontoSha}`]) || 0);
  const later = [];
  if (onBranch && paths.length) {
    let cur = null;
    for (const line of git(repo, ['log', '--format=@@%H%x09%s', '--name-only', '--no-renames', `${commit}..${ontoSha}`, '--', ...paths]).split('\n')) {
      if (line.startsWith('@@')) { const [h, s] = line.slice(2).split('\t'); cur = { commit: h, subject: s, files: [] }; later.push(cur); } else if (line && cur && paths.includes(line)) cur.files.push(line);
    }
  }
  if (later.length) {
    finding(findings, 'medium', 'later-commits', `${plural(later.length, 'later commit')} on ${onto} changed the same files`,
      'Work built on this change. Read each before reverting: a revert either conflicts there or silently takes their lines out too.',
      later.map((c) => `${c.commit.slice(0, 9)} ${c.subject} (${c.files.join(', ')})`));
  }

  // Trial revert: a three-way merge of the commit's parent onto the branch, with the commit as base.
  const conflicts = trialMerge(repo, { base: commit, ours: ontoSha, theirs: parent });
  if (conflicts === null) notChecked.unshift('Whether the revert conflicts: this git cannot run merge-tree --write-tree --merge-base (git 2.40 or later can).');
  if (conflicts && conflicts.length) {
    const by = (p) => later.filter((c) => c.files.includes(p)).map((c) => c.commit.slice(0, 9));
    finding(findings, 'high', 'conflicts', `A revert of ${short} on ${onto} conflicts in ${plural(conflicts.length, 'file')}`,
      'Each needs a decision: also revert the later commit, keep its part, or switch the feature off instead of reverting.',
      conflicts.map((p) => { const b = by(p); return b.length ? `${p} (changed later by ${b.join(', ')})` : p; }));
  }

  // Migrations: a revert deletes the files the commit added, but never the schema they made.
  const migrations = files.filter((f) => f.areas.includes('migrations'));
  if (migrations.length) {
    const folders = [...new Set(migrations.map((f) => dirname(f.path)))];
    const laterMigrations = onBranch ? git(repo, ['log', '--diff-filter=A', '--name-only', '--format=', `${commit}..${ontoSha}`, '--', ...folders]).split('\n').filter(Boolean).sort() : [];
    const added = migrations.filter((f) => f.status === 'A');
    finding(findings, 'high', 'migrations', `The commit has ${plural(migrations.length, 'migration or schema file')}; a revert does not undo the schema`,
      `${added.length ? `A plain revert deletes ${plural(added.length, 'migration')} it added. ` : ''}Where a migration has run, its tables and columns stay and rows written since stay. Keep the files${laterMigrations.length ? `: ${plural(laterMigrations.length, 'later migration')} in the same folder may depend on them` : ''}. Removing schema is a separate, new migration and a data decision for the user.`,
      [...migrations.map((f) => `${f.path} (${f.status === 'A' ? 'added; a revert deletes it' : f.status === 'D' ? 'deleted; a revert restores it' : 'changed'})`), ...laterMigrations.map((p) => `${p} (added later)`)]);
  }

  // Version lines the commit moved, and where they stand now.
  const removed = new Map(), addedV = new Map();
  const walker = new DiffWalker({
    onAdded: (line, _n, path) => { const v = path && VERSION_FILE.test(path) && VERSION_LINE.exec(line); if (v && !addedV.has(path)) addedV.set(path, v[1]); },
    onRemoved: (line, path) => { const v = path && VERSION_FILE.test(path) && VERSION_LINE.exec(line); if (v && !removed.has(path)) removed.set(path, v[1]); },
  });
  const versionFiles = paths.filter((p) => VERSION_FILE.test(p));
  if (versionFiles.length) for (const line of git(repo, ['diff', '-U0', '--no-renames', parent, commit, '--', ...versionFiles]).split('\n')) walker.feed(line);
  const versions = [];
  for (const [path, to] of addedV) {
    const from = removed.get(path);
    if (!from || from === to) continue;
    const now = versionLine(git(repo, ['cat-file', '-p', `${ontoSha}:${path}`], { allowFail: true }) || '');
    versions.push({ path, from, to, now });
  }
  if (versions.length) {
    const moved = versions.some((v) => v.now && v.now !== v.to);
    finding(findings, 'medium', 'versions', `The commit changed the version in ${plural(versions.length, 'file')}`,
      `A plain revert sets ${versions.length === 1 ? 'it' : 'them'} back${moved ? ', and the version has moved on since' : ''}. Installed copies only update when the version goes up, so move it forward instead, everywhere the repository keeps it.`,
      versions.map((v) => `${v.path}: ${v.from} → ${v.to}${v.now ? `, now ${v.now}` : ''}`));
  }

  const locks = files.filter((f) => f.areas.includes('dependencies'));
  if (locks.length) finding(findings, 'medium', 'dependencies', `${plural(locks.length, 'dependency manifest or lockfile')} changed`,
    'A revert puts the old dependency versions back. Reinstall from the reverted lockfile and run the checks; regenerate the lockfile rather than resolving its conflicts by hand.', locks.map((f) => f.path));
  const generated = files.filter((f) => f.areas.includes('generated') && !f.areas.includes('dependencies'));
  if (generated.length) finding(findings, 'medium', 'generated', `${plural(generated.length, 'generated or vendored file')} changed`,
    'Rebuild them from the reverted source with the repository\'s own command rather than reverting them by hand.', generated.map((f) => f.path));

  if (onto === 'HEAD') {
    const dirty = git(repo, ['status', '--porcelain', '--untracked-files=no']).split('\n').filter(Boolean);
    if (dirty.length) finding(findings, 'medium', 'uncommitted', `${plural(dirty.length, 'tracked file')} with uncommitted changes`, 'git revert needs a clean working tree.', dirty.map((l) => l.slice(3)));
  }

  finding(findings, 'info', 'files', `${plural(files.length, 'file')} in ${short}`, null,
    files.map((f) => `${f.status} ${f.path}${f.areas.some((a) => !['code', 'other', 'tests', 'docs'].includes(a)) ? ` [${f.areas.join(', ')}]` : ''}`));

  const verdict = !onBranch ? 'Not on this branch.' : conflicts === null ? 'Conflicts not checked.' : conflicts.length ? `Conflicts in ${plural(conflicts.length, 'file')}.` : 'Applies without conflicts.';
  return {
    tool: 'Revert check',
    target: repo,
    summary: [
      `${short} ${subject}`,
      `Reverting it on ${onto} (${ontoSha.slice(0, 9)}): ${verdict} ${plural(since, 'commit')} since it; ${plural(later.length, 'commit')} of them changed its files.`,
    ],
    findings,
    facts: { commit, subject, parents, onto, ontoCommit: ontoSha, onBranch, commitsSince: since, files, later, conflicts, versions },
    notChecked,
  };
}

if (process.argv[1]?.endsWith('revert.mjs')) runCli(main, USAGE);
