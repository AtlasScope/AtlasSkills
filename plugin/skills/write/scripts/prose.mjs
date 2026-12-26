#!/usr/bin/env node
// prose.mjs: a deterministic check of English prose in Markdown or plain text.
//
// It measures formula and density: how long the sentences are, how often stock
// patterns and filler words appear, whether plain words would do. It does not
// measure truth, the quality of the ideas, or who or what wrote the text, and
// its numbers must never be used to claim a text was or was not written by a person.
//
// Node standard library only. Works offline. English only.

import { existsSync, readFileSync, readdirSync, realpathSync, statSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseMarkdown, cleanInline, maskQuoted, lineAt, straighten } from './lib/markdown.mjs';
import {
  countWords, fleschKincaidGrade, fleschReadingEase, percentile, splitSentences, syllables, tokens,
} from './lib/readability.mjs';
import { GROUPS, RULES, RULE_IDS, ruleById } from './lib/rules.mjs';
import { PLAIN_WORDS, STYLE_VOCAB } from './lib/tables.mjs';

export {
  parseMarkdown, cleanInline, maskQuoted, lineAt, countWords, syllables, splitSentences, tokens,
  fleschReadingEase, fleschKincaidGrade, percentile, RULES, RULE_IDS, GROUPS, PLAIN_WORDS, STYLE_VOCAB,
};

export const VERSION = 1;
export const DISCLAIMER = 'Measures formula and density, not truth, the quality of the ideas or who wrote it. Never use it to claim a text was or was not written by a person.';

const round = (n, d = 1) => (n === null || n === undefined ? null : Math.round(n * 10 ** d) / 10 ** d);

/** Parse a terms file: "allow: term", "flag: term -> replacement", "#" comments. A bare line is a flag. */
export function parseTerms(text = '') {
  const flag = new Map();
  const allow = new Set();
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/\s+#.*$/, '').trim();
    if (!line || line.startsWith('#')) continue;
    const a = /^allow:\s*(.+)$/i.exec(line);
    if (a) { allow.add(straighten(a[1].trim().toLowerCase())); continue; }
    const body = line.replace(/^flag:\s*/i, '');
    const [term, suggest] = body.split(/\s*(?:->|=>)\s*/);
    if (term) flag.set(term.trim(), (suggest || '').trim());
  }
  return { flag, allow };
}

/** Build the document model the rules read. */
export function buildDoc(source, { terms } = {}) {
  const { units, quotes, skipped } = parseMarkdown(source);
  const sentences = [];
  const byUnit = new Map();
  let words = 0;
  for (const unit of units) {
    words += countWords(unit.text);
    if (unit.type === 'heading') continue;
    const list = [];
    for (const s of splitSentences(unit.text)) {
      const n = countWords(s.text);
      if (!n) continue;
      const ended = /[.!?]["'\u201D\u2019)\]]*$/.test(s.text);
      const counted = unit.type === 'paragraph' ? n >= 3 : !unit.header && n >= 5 && (ended || n >= 10);
      const sentence = { ...s, unit, masked: unit.masked.slice(s.start, s.end), words: n, counted };
      list.push(sentence);
      sentences.push(sentence);
    }
    byUnit.set(unit, list);
  }
  const counted = sentences.filter((s) => s.counted);
  const lengths = counted.map((s) => s.words);
  const total = lengths.reduce((a, b) => a + b, 0);
  let syl = 0;
  for (const s of counted) for (const t of tokens(s.text)) syl += syllables(t.word);
  const mean = lengths.length ? total / lengths.length : 0;
  const sd = lengths.length > 1 ? Math.sqrt(lengths.reduce((a, n) => a + (n - mean) ** 2, 0) / lengths.length) : 0;
  const sorted = [...lengths].sort((a, b) => a - b);
  const over30 = lengths.filter((n) => n > 30).length;
  const stats = {
    words,
    sentences: lengths.length,
    paragraphs: units.filter((u) => u.type === 'paragraph').length,
    headings: units.filter((u) => u.type === 'heading').length,
    listItems: units.filter((u) => u.type === 'list').length,
    meanWords: round(mean),
    p90Words: percentile(sorted, 90),
    longestWords: sorted.length ? sorted[sorted.length - 1] : 0,
    over30,
    over30Share: lengths.length ? round(over30 / lengths.length, 3) : 0,
    sdWords: round(sd),
    cv: mean ? round(sd / mean, 2) : null,
    syllables: syl,
    readingEase: round(fleschReadingEase(total, lengths.length, syl)),
    grade: round(fleschKincaidGrade(total, lengths.length, syl)),
    quotedBlocks: quotes.length,
    quotedWords: quotes.reduce((a, q) => a + countWords(q.text), 0),
    codeBlocks: skipped.codeBlocks,
  };
  return { units, quotes, skipped, sentences, byUnit, words, stats, terms: terms || { flag: new Map(), allow: new Set() } };
}

// The score. Four parts, each a penalty with a cap, each a density per 1,000 words
// (texts under 500 words are counted as 500 so that one finding cannot sink a note).
//   formula          5.0 points per formula finding per 1,000 words, cap 50
//   filler words     2.5 points per filler-word finding per 1,000 words, cap 25
//   plain language   1.5 points per plain-language finding per 1,000 words, cap 15
//   length, rhythm   40 x share of sentences over 30 words, plus 1 point per rhythm finding per 1,000 words, cap 10
// Questions (consistency, initialisms) and notes (passive voice) are not scored.
export const SCORE_PARTS = [
  { id: 'formula', label: 'formula patterns', per: 5, cap: 50 },
  { id: 'words', label: 'filler words', per: 2.5, cap: 25 },
  { id: 'plain', label: 'plain language', per: 1.5, cap: 15 },
  { id: 'rhythm', label: 'length and rhythm', per: 1, cap: 10 },
];

export function score(stats, findings) {
  const denom = Math.max(stats.words, 500) / 1000;
  const count = (group) => findings.filter((f) => f.severity === 'fix' && ruleById.get(f.rule).group === group).length;
  const parts = SCORE_PARTS.map((p) => {
    const n = count(p.id);
    let raw = (p.per * n) / denom;
    if (p.id === 'rhythm') raw += 40 * stats.over30Share;
    return { id: p.id, label: p.label, findings: n, per1000: round(n / denom), penalty: round(Math.min(p.cap, raw)), cap: p.cap };
  });
  const total = Math.max(0, Math.round(100 - parts.reduce((a, p) => a + p.penalty, 0)));
  return { total, parts, note: DISCLAIMER };
}

/** Analyse one document. Returns { stats, score, findings, counts }. */
export function analyse(source, { terms, only, skip } = {}) {
  const doc = buildDoc(source, { terms });
  const wanted = (id) => (!only || only.includes(id)) && !(skip && skip.includes(id));
  const findings = [];
  for (const rule of RULES) {
    if (!wanted(rule.id)) continue;
    for (const f of rule.detect(doc)) {
      if (f.key && doc.terms.allow.has(f.key)) continue;
      if (doc.terms.allow.has(straighten(String(f.text)).toLowerCase())) continue;
      findings.push({ rule: rule.id, severity: rule.severity, ...f });
    }
  }
  const counts = {};
  for (const f of findings) counts[f.rule] = (counts[f.rule] || 0) + 1;
  return { stats: doc.stats, score: score(doc.stats, findings), findings, counts };
}
export const analyze = analyse;

// These rules put counts in the text they report, so an unrelated edit rewords an old finding. They are
// recognised by what they are about: numbers dropped, and names in one order however often each is used.
const COUNTED = new Set(['monotone-rhythm', 'repeated-openers', 'uniform-paragraphs', 'inconsistent-terms', 'inconsistent-capitalisation', 'numeral-style']);
const identity = (f) => {
  if (f.rule === 'bold-label-list' && f.count) return 'list'; // which labels are in it may change
  const text = straighten(String(f.text));
  return COUNTED.has(f.rule) ? text.replace(/\d+(?:\.\d+)?/g, '#').split(' / ').sort().join(' / ') : text;
};
const keyOf = (f, withFile) => `${withFile ? `${f.file}\u0000` : ''}${f.rule}\u0000${identity(f).toLowerCase().replace(/\s+/g, ' ')}`;

/**
 * Findings in `current` that are not in `baseline`. Both are lists of findings (with `file` when
 * more than one file is involved). Matching ignores line numbers, so moved text is not new.
 */
export function newFindings(current, baseline, { withFile = false } = {}) {
  const have = new Map();
  for (const f of baseline) {
    if (f.severity === 'info') continue;
    const k = keyOf(f, withFile);
    have.set(k, (have.get(k) || 0) + 1);
  }
  const out = [];
  for (const f of current) {
    if (f.severity === 'info') continue;
    const k = keyOf(f, withFile);
    const left = have.get(k) || 0;
    if (left > 0) have.set(k, left - 1);
    else out.push(f);
  }
  return out;
}

/** The three highest-value fixes, in plain words. */
export function topFixes(findings, n = 3) {
  const by = new Map();
  for (const f of findings) {
    if (f.severity !== 'fix') continue;
    if (!by.has(f.rule)) by.set(f.rule, []);
    by.get(f.rule).push(f);
  }
  return [...by.entries()]
    .map(([id, list]) => ({ rule: ruleById.get(id), list, impact: ruleById.get(id).weight * list.length }))
    .sort((a, b) => b.impact - a.impact || RULE_IDS.indexOf(a.rule.id) - RULE_IDS.indexOf(b.rule.id))
    .slice(0, n)
    .map(({ rule, list }) => ({
      rule: rule.id,
      count: list.length,
      line: list[0].line,
      example: list[0].text,
      text: `${rule.name} (${list.length}): ${rule.fix}`,
    }));
}

const fmt = (n) => (n === null || n === undefined ? 'n/a' : String(n));
const quote = (s) => `"${String(s).replace(/\s+/g, ' ')}"`;

/** Human-readable report for one analysed file. */
export function renderReport(file, result, { max = 5, baseline = null } = {}) {
  const { stats, findings } = result;
  const lines = [];
  const real = findings.filter((f) => f.severity !== 'info');
  lines.push(`${file}`);
  lines.push(`  ${stats.words.toLocaleString('en-US')} words, ${stats.sentences} sentences. Mean ${fmt(stats.meanWords)} words a sentence, 90th percentile ${stats.p90Words}, longest ${stats.longestWords}. ${Math.round(stats.over30Share * 100)}% of sentences run over 30 words.`);
  lines.push(`  Reading ease ${fmt(stats.readingEase)} (Flesch, higher is easier). Grade ${fmt(stats.grade)} (Flesch-Kincaid, US school grade). Sentence-length spread ${fmt(stats.cv)} (under 0.30 is monotone). Dashes ${fmt(stats.dashesPer1000 ?? 0)} per 1,000 words.`);
  const s = result.score;
  lines.push(`  Formula score ${s.total}/100 = 100 ${s.parts.map((p) => `- ${p.penalty} ${p.label}`).join(' ')}.`);
  lines.push(`    Each part is a penalty per 1,000 words with a cap: ${s.parts.map((p) => `${p.label} ${p.findings} found, cap ${p.cap}`).join('; ')}.`);
  lines.push(`    The score ${DISCLAIMER.charAt(0).toLowerCase()}${DISCLAIMER.slice(1)}`);
  if (baseline) lines.push(`  Against the baseline: ${baseline.added} new finding${baseline.added === 1 ? '' : 's'} (${baseline.before} before, ${baseline.now} now). Only new findings are listed.`);
  if (!real.length) {
    lines.push('', baseline ? '  Nothing new.' : '  Nothing to fix.');
  } else {
    const top = topFixes(findings);
    if (top.length) {
      lines.push('', '  Fix first');
      top.forEach((t, i) => lines.push(`    ${i + 1}. ${t.text} First at line ${t.line}: ${quote(t.example)}`));
    }
  }
  for (const [group, title, blurb] of GROUPS) {
    const rules = RULES.filter((r) => r.group === group && findings.some((f) => f.rule === r.id));
    if (!rules.length) continue;
    lines.push('', `  ${title}. ${blurb}`);
    for (const rule of rules) {
      const list = findings.filter((f) => f.rule === rule.id);
      lines.push(`    ${rule.id} (${list.length}). ${rule.fix}`);
      const show = max > 0 ? list.slice(0, max) : list;
      for (const f of show) {
        const extra = f.suggest ? `  ->  ${f.suggest}` : f.note ? `  (${f.note})` : '';
        const ctx = f.context && f.context !== f.text ? `   | ${f.context}` : '';
        lines.push(`      line ${String(f.line).padEnd(4)} ${quote(f.text)}${extra}${ctx}`);
      }
      if (list.length > show.length) lines.push(`      and ${list.length - show.length} more (--max 0 lists all)`);
    }
  }
  if (stats.quotedBlocks) lines.push('', `  Quoted material: ${stats.quotedBlocks} blockquote${stats.quotedBlocks === 1 ? '' : 's'}, ${stats.quotedWords} words, not scored.`);
  return lines.join('\n');
}

// ---------------------------------------------------------------- files

const EXT = /\.(?:md|mdx|markdown|txt)$/i;
const SKIP_DIRS = new Set(['node_modules', '.git']);

function walk(dir, out) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('.') || SKIP_DIRS.has(entry.name)) continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (EXT.test(entry.name)) out.push(full);
  }
}

function globToRegExp(glob) {
  let re = '';
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i];
    if (c === '*') {
      if (glob[i + 1] === '*') { re += '.*'; i++; if (glob[i + 1] === '/') i++; } else re += '[^/]*';
    } else if (c === '?') re += '[^/]';
    else re += c.replace(/[.+^${}()|[\]\\]/g, '\\$&');
  }
  return new RegExp(`^${re}$`);
}

/** Expand files, folders and globs into a sorted list of text files. */
export function expandPaths(args, cwd = process.cwd()) {
  const out = [];
  for (const arg of args) {
    if (/[*?]/.test(arg)) {
      const norm = arg.split(sep).join('/');
      const base = norm.slice(0, norm.search(/[*?]/)).replace(/[^/]*$/, '') || '.';
      const re = globToRegExp(norm.replace(/^\.\//, ''));
      const found = [];
      try { walk(resolve(cwd, base), found); } catch { /* no such folder */ }
      for (const f of found) {
        const rel = relative(cwd, f).split(sep).join('/');
        if (re.test(rel) || re.test(f.split(sep).join('/'))) out.push(f);
      }
      continue;
    }
    const full = resolve(cwd, arg);
    const st = statSync(full, { throwIfNoEntry: false });
    if (!st) throw new Error(`No such file or folder: ${arg}`);
    if (st.isDirectory()) walk(full, out);
    else out.push(full);
  }
  return [...new Set(out)].sort();
}

// ---------------------------------------------------------------- command line

const HELP = `prose.mjs: check English prose in Markdown or plain text.

  node prose.mjs [options] <file | folder | glob> ...
  cat draft.md | node prose.mjs [options]

Reads .md, .mdx, .markdown and .txt. Code, URLs, front matter, HTML and table structure are
ignored. Blockquotes are reported and not scored. English only.

Options
  --json               machine-readable output (every finding; --max does not apply)
  --only <rule,...>    run only these rules
  --skip <rule,...>    leave these rules out
  --max <n>            findings listed per rule in the report (default 5; 0 lists all)
  --baseline <file>    a saved --json run; report only findings that are new since then
  --terms <file>       terms to allow or flag:  "allow: term"  or  "flag: term -> plain word"
  --list-rules         print every rule: id, what it matches, what it leaves alone
  --help

Score
  100 minus four penalties, each per 1,000 words and capped (a text under 500 words counts as 500):
    formula patterns     5 points per finding per 1,000 words, cap 50
    filler words         2.5 points per finding per 1,000 words, cap 25
    plain language       1.5 points per finding per 1,000 words, cap 15
    length and rhythm    40 x share of sentences over 30 words + 1 point per rhythm finding per 1,000 words, cap 10
  Questions and notes are not scored. The score ${DISCLAIMER.charAt(0).toLowerCase()}${DISCLAIMER.slice(1)}

Exit codes
  0 nothing to fix (or nothing new against the baseline)   1 findings   2 usage error
`;

function parseArgs(argv) {
  const opts = { json: false, max: 5, paths: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const value = () => {
      const v = argv[++i];
      if (v === undefined) throw new Error(`${a} needs a value`);
      return v;
    };
    if (a === '--json') opts.json = true;
    else if (a === '--help' || a === '-h') opts.help = true;
    else if (a === '--list-rules') opts.listRules = true;
    else if (a === '--only') opts.only = value().split(',').map((s) => s.trim()).filter(Boolean);
    else if (a === '--skip') opts.skip = value().split(',').map((s) => s.trim()).filter(Boolean);
    else if (a === '--max') { opts.max = Number(value()); if (!Number.isInteger(opts.max) || opts.max < 0) throw new Error('--max needs a whole number'); } else if (a === '--baseline') opts.baseline = value();
    else if (a === '--terms') opts.terms = value();
    else if (a === '-') opts.stdin = true;
    else if (a.startsWith('--')) throw new Error(`Unknown option: ${a}`);
    else opts.paths.push(a);
  }
  for (const id of [...(opts.only || []), ...(opts.skip || [])]) {
    if (!ruleById.has(id)) throw new Error(`Unknown rule: ${id}. Run --list-rules.`);
  }
  return opts;
}

export function listRules(json = false) {
  if (json) return JSON.stringify(RULES.map(({ detect, ...r }) => r), null, 2);
  return RULES.map((r) => `${r.id}  [${r.group}, ${r.severity}]\n  ${r.name}. ${r.why}\n  Fix: ${r.fix}\n  Matches: ${r.pattern}\n  Leaves alone: ${r.guard}`).join('\n\n');
}

/** Run the command line. Returns { code, stdout, stderr } so it can be tested without a process. */
export function run(argv, { stdin = '', cwd = process.cwd() } = {}) {
  let opts;
  try { opts = parseArgs(argv); } catch (err) { return { code: 2, stdout: '', stderr: `${err.message}\n\n${HELP}` }; }
  if (opts.help) return { code: 0, stdout: HELP, stderr: '' };
  if (opts.listRules) return { code: 0, stdout: `${listRules(opts.json)}\n`, stderr: '' };
  let inputs;
  let terms;
  let base = null;
  try {
    if (opts.terms) terms = parseTerms(readFileSync(resolve(cwd, opts.terms), 'utf8'));
    if (opts.baseline) base = JSON.parse(readFileSync(resolve(cwd, opts.baseline), 'utf8'));
    if (opts.paths.length) {
      inputs = expandPaths(opts.paths, cwd).map((f) => ({ file: relative(cwd, f) || f, source: readFileSync(f, 'utf8') }));
      if (!inputs.length) throw new Error('No .md, .mdx or .txt files matched.');
    } else {
      if (!stdin.trim()) throw new Error('Nothing to read. Give a file, a folder, a glob, or pipe text in.');
      inputs = [{ file: '(stdin)', source: stdin }];
    }
  } catch (err) {
    return { code: 2, stdout: '', stderr: `${err.message}\n` };
  }
  if (base && !Array.isArray(base.files)) return { code: 2, stdout: '', stderr: 'The baseline is not a saved --json run of this tool.\n' };

  const files = inputs.map(({ file, source }) => ({ file, ...analyse(source, { terms, only: opts.only, skip: opts.skip }) }));
  let fresh = null;
  if (base) {
    const withFile = files.length > 1 || base.files.length > 1;
    const tag = (list) => list.flatMap((f) => f.findings.map((x) => ({ ...x, file: f.file })));
    fresh = newFindings(tag(files), tag(base.files), { withFile });
  }
  const real = (list) => list.filter((f) => f.severity !== 'info').length;
  const total = files.reduce((a, f) => a + real(f.findings), 0);
  const code = (base ? fresh.length : total) > 0 ? 1 : 0;

  if (opts.json) {
    const payload = {
      tool: 'prose', version: VERSION, language: 'en', note: DISCLAIMER,
      files: files.map((f) => ({ file: f.file, stats: f.stats, score: f.score, counts: f.counts, fixFirst: topFixes(f.findings), findings: f.findings })),
      totals: { files: files.length, words: files.reduce((a, f) => a + f.stats.words, 0), findings: total },
    };
    if (base) payload.baseline = { file: opts.baseline, new: fresh };
    return { code, stdout: `${JSON.stringify(payload, null, 2)}\n`, stderr: '' };
  }

  const out = [`prose: English prose check. ${DISCLAIMER}`, ''];
  for (const f of files) {
    let view = f;
    let info = null;
    if (base) {
      const mine = fresh.filter((x) => x.file === f.file);
      const baseFile = base.files.find((b) => b.file === f.file) || (base.files.length === 1 && files.length === 1 ? base.files[0] : { findings: [] });
      info = { added: mine.length, before: real(baseFile.findings), now: real(f.findings) };
      view = { ...f, findings: mine };
    }
    out.push(renderReport(f.file, view, { max: opts.max, baseline: info }), '');
  }
  if (files.length > 1) {
    out.push(`${files.length} files, ${files.reduce((a, f) => a + f.stats.words, 0).toLocaleString('en-US')} words, ${base ? `${fresh.length} new findings` : `${total} findings`}.`);
  }
  return { code, stdout: `${out.join('\n').trimEnd()}\n`, stderr: '' };
}

if (existsSync(process.argv[1] ?? '') && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const argv = process.argv.slice(2);
  let stdin = '';
  let parsed = null;
  try { parsed = parseArgs(argv); } catch { /* run() reports it */ }
  if (parsed && !parsed.help && !parsed.listRules && !parsed.paths.length && !process.stdin.isTTY) {
    try { stdin = readFileSync(0, 'utf8'); } catch { stdin = ''; }
  }
  const res = run(argv, { stdin });
  if (res.stderr) process.stderr.write(res.stderr);
  if (res.stdout) process.stdout.write(res.stdout);
  process.exitCode = res.code;
}
