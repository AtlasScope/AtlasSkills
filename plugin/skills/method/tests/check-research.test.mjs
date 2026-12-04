import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { checkLedger, normalizeUrl, parseLedger } from '../scripts/check-research.mjs';

const script = fileURLToPath(new URL('../scripts/check-research.mjs', import.meta.url));
const HEAD = '# Research: decision records\n\nQuestion: What goes in a decision record?\nDate: 2026-12-02\n\n';
const SOURCES = '\n## Sources\n\n- [S1] primary | Nygard, "Documenting Architecture Decisions", 2011. https://www.cognitect.com/blog/2011/11/15/documenting-architecture-decisions\n- [S2] secondary | Fowler, "Architecture Decision Record". https://martinfowler.com/bliki/ArchitectureDecisionRecord.html\n';
const kinds = async (text, opts) => (await checkLedger(text, opts)).findings.map((f) => f.kind);

test('a ledger where every claim is sourced or marked has no problems', async () => {
  const r = await checkLedger(HEAD + '## Findings\n\n- A record has a title, context, decision, status and consequences. [S1]\n- The term is credited to Nygard. [S2]\n- (inference) A solo builder can drop the status history.\n' + SOURCES);
  assert.equal(r.findings.filter((f) => f.level === 'problem').length, 0);
  assert.deepEqual([r.claims, r.supported, r.marked, r.sources], [3, 2, 1, 2]);
  assert.equal(r.tally.primary, 1);
  assert.equal(r.tally.secondary, 1);
  assert.equal(r.online, null);
});

test('claims without a source, and citations of sources that do not exist, are problems', async () => {
  const k = await kinds(HEAD + '## Findings\n\n- Most teams keep decision records.\n- The format is a standard. [S9]\n- Records are short. [S1]\n- It was coined by Nygard. [S2]\n' + SOURCES);
  assert.deepEqual(k.filter((x) => ['unsupported', 'unknown-source'].includes(x)).sort(), ['unknown-source', 'unsupported']);
});

test('only claim sections are checked; open questions and method notes are left alone', async () => {
  const text = HEAD + '## Method\n\n- Searched the two original articles first.\n\n## Findings\n\n- Records are short. [S1]\n- Coined by Nygard in his article. [S2]\n\n## Open questions\n\n- Whether old records should be deleted.\n' + SOURCES;
  assert.equal(parseLedger(text).claims.length, 2);
  assert.deepEqual(await kinds(text), []);
});

test('the same page listed twice is caught through tracking parameters, www and trailing slashes', async () => {
  assert.equal(normalizeUrl('https://www.Example.org/a/b/?utm_source=x#top'), normalizeUrl('https://example.org/a/b'));
  assert.notEqual(normalizeUrl('https://example.org/a?page=2'), normalizeUrl('https://example.org/a?page=3'));
  const k = await kinds(HEAD + '## Findings\n\n- Records are short. [S1] [S2] [S3]\n' + SOURCES + '- [S3] primary | Same article. https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions/?utm_source=mail\n');
  assert.deepEqual(k, ['duplicate-url']);
});

test('sources nobody can check are problems: no link, half a link, a placeholder address', async () => {
  const k = await kinds(HEAD + '## Findings\n\n- Records are short. [S1] [S2] [S3] [S4] [S5]\n' + SOURCES + '- [S3] community | A talk I saw.\n- [S4] vendor | Report. www.vendor-stats.io/report\n- [S5] vendor | Survey. https://example.com/survey\n- [S6] secondary | Evans, Domain-Driven Design, 2003. ISBN 978-0-321-12521-7\n');
  assert.deepEqual(k.filter((x) => x !== 'unused-source').sort(), ['bad-url', 'dead-url', 'no-locator']);
});

test('source types are tallied; a ledger with no primary source is a problem', async () => {
  const r = await checkLedger(HEAD + '## Findings\n\n- Records are short. [S1]\n\n## Sources\n\n- [S1] secondary | A summary. https://martinfowler.com/bliki/ArchitectureDecisionRecord.html\n- [S2] blog | A post. https://martinfowler.com/bliki/UbiquitousLanguage.html\n');
  assert.equal(r.tally.secondary, 1);
  assert.equal(r.tally.untyped, 1);
  const k = r.findings.map((f) => f.kind);
  assert.ok(k.includes('no-primary'));
  assert.ok(k.includes('no-type'));
});

test('a figure resting on one non-primary source is noted', async () => {
  const k = await kinds(HEAD + '## Findings\n\n- Adoption rose 30% last year. [S2]\n- The article dates from 2011. [S1]\n' + SOURCES);
  assert.deepEqual(k, ['thin-number']);
});

test('offline by default: no fetch is made unless --online is passed', async () => {
  let calls = 0;
  const fetch = async () => (calls++, { status: 200 });
  await checkLedger(HEAD + '## Findings\n\n- Records are short. [S1] [S2]\n' + SOURCES, { fetch });
  assert.equal(calls, 0);
});

test('--online: gone pages are problems, refused or failed checks are notes', async () => {
  const fetch = async (url) => {
    if (url.includes('cognitect')) return { status: 404 };
    throw new Error('network down');
  };
  const r = await checkLedger(HEAD + '## Findings\n\n- Records are short. [S1] [S2]\n' + SOURCES, { online: true, fetch });
  assert.deepEqual(r.online, { checked: 2, dead: 1, unknown: 1 });
  assert.deepEqual(r.findings.map((f) => `${f.level}:${f.kind}`), ['problem:dead-url', 'note:unchecked-url']);
});

test('CLI: exit codes, summary lines and JSON', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'method-r-'));
  fs.writeFileSync(path.join(dir, 'good.md'), HEAD + '## Findings\n\n- Records are short. [S1] [S2]\n' + SOURCES);
  fs.writeFileSync(path.join(dir, 'bad.md'), HEAD + '## Findings\n\n- Records are always short.\n' + SOURCES);
  const good = spawnSync('node', [script, path.join(dir, 'good.md')], { encoding: 'utf8' });
  assert.equal(good.status, 0);
  assert.match(good.stdout, /claims: 1 \(1 sourced, 0 marked, 0 unsupported\)/);
  assert.match(good.stdout, /not checked online/);
  assert.equal(spawnSync('node', [script, path.join(dir, 'bad.md')]).status, 1);
  assert.equal(spawnSync('node', [script, '--nope']).status, 2);
  assert.equal(JSON.parse(spawnSync('node', [script, path.join(dir, 'good.md'), '--json'], { encoding: 'utf8' }).stdout).sources, 2);
});

test('a fact read in the project itself is marked (observed) with its file, and counts as marked, not unsupported', async () => {
  const r = await checkLedger(HEAD + '## Findings\n\n- A record has a title and a decision. [S1]\n- (observed) docs/decisions/0001.md has no status line.\n' + SOURCES);
  assert.equal(r.findings.filter((f) => f.level === 'problem').length, 0);
  assert.deepEqual([r.claims, r.supported, r.marked], [2, 1, 1]);
  assert.match(r.findings.find((f) => f.kind === 'marked').message, /^\(observed\)/);
});
