#!/usr/bin/env node
// compare.mjs: what an edit changed, in numbers, and whether the facts survived.
//
//   node compare.mjs <before> <after> [--json] [--terms <file>]
//
// Facts are the things an edit must not drop or change without the writer knowing:
// numbers, dates, money, percentages, URLs, code, proper nouns and quoted strings.
// Every one found in the before is looked for in the after. Exit 0 when nothing was
// lost or altered and the edit added no findings, 1 otherwise, 2 on a usage error.

import { splitSentences as _split } from './lib/readability.mjs';
import { STOPWORDS as _STOP } from './lib/tables.mjs';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { analyse, newFindings, parseTerms, DISCLAIMER, RULE_IDS } from './prose.mjs';

const MONTH = '(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)';
const DATE = new RegExp(`\\b\\d{4}-\\d{2}-\\d{2}\\b|\\b\\d{1,2}/\\d{1,2}/\\d{2,4}\\b|\\b\\d{1,2}(?:st|nd|rd|th)?\\s+${MONTH}\\.?(?:,?\\s+\\d{4})?\\b|\\b${MONTH}\\.?\\s+\\d{1,2}(?:st|nd|rd|th)?(?:,\\s*\\d{4})?\\b|\\b${MONTH}\\.?\\s+\\d{4}\\b|\\bQ[1-4]\\s+\\d{4}\\b`, 'g');
const MONEY = /[$\u00A3\u20AC\u00A5]\s?\d[\d,]*(?:\.\d+)?(?:\s?(?:k|m|bn|million|billion|thousand|trillion)\b)?|\b\d[\d,]*(?:\.\d+)?\s?(?:USD|EUR|GBP|dollars?|pounds?|euros?|cents?|pence)\b/gi;
const PERCENT = /\b\d[\d,]*(?:\.\d+)?\s?(?:%|percent\b|per cent\b)/gi;
const NUMBER = /(?<![\w.])\d[\d,]*(?:\.\d+)?(?:[a-z%]+\b)?/gi;
const NUMBER_WORDS = { two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
const URL_RE = /\bhttps?:\/\/[^\s<>)\]"']+|\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;
const QUOTED = /"([^"\n]{2,300})"|\u201C([^\u201D\n]{2,300})\u201D/g;
const SENTENCE_START = /(?:^[\s\-+]*(?:\d+[.)])?\s*|[.!?:]\s+|[("\u201C]\s*)$/;

const OPENERS = /^(?:The|A|An|This|That|These|Those|It|We|You|He|She|They|If|In|On|At|For|And|But|Or|So|To|No|Yes|When|While|After|Before|Our|My|Your|Their|His|Her|Its|As|By|With|From|There|Here|What|Why|How|Who|Where|Then|Now|Also|Each|Every|Some|All|Most|Many|One|Two|New|See|Read|Run|Use|Add|Open|Since|Until|Once|Both|Only|Not)$/;
const norm = (s) => s.replace(/\s+/g, ' ').trim();
const add = (map, key, shown) => { if (key && !map.has(key)) map.set(key, shown ?? key); };

/**
 * Pull the checkable facts out of a text. Returns a Map per kind: normalised key -> text as written.
 * Number words from two to ninety are read as numbers, so "three" and "3" are the same fact.
 */
export function extractFacts(source) {
  const facts = { code: new Map(), url: new Map(), quote: new Map(), date: new Map(), money: new Map(), percent: new Map(), number: new Map(), name: new Map() };
  let text = source.replace(/\r\n?/g, '\n');

  text = text.replace(/^(?:`{3,}|~{3,})[^\n]*\n([\s\S]*?)^(?:`{3,}|~{3,})\s*$/gm, (m, body) => { add(facts.code, norm(body), norm(body).slice(0, 80)); return '\n'; });
  text = text.replace(/(`+)(?!`)(.+?)\1(?!`)/g, (m, t, body) => { add(facts.code, norm(body)); return ' \uE000 '; });
  text = text.replace(URL_RE, (m, target) => {
    const url = (target || m).replace(/[.,;:!?]+$/, '');
    add(facts.url, url);
    return target !== undefined ? ']' : ' \uE003 ';
  });
  for (const m of text.matchAll(QUOTED)) add(facts.quote, norm(m[1] || m[2]).toLowerCase(), norm(m[1] || m[2]));

  const take = (re, map, key = (s) => norm(s).toLowerCase().replace(/[, ]/g, '')) => {
    text = text.replace(re, (m) => { add(map, key(m), norm(m)); return ' \uE003 '; });
  };
  take(DATE, facts.date, (s) => norm(s).toLowerCase().replace(/[.,]/g, '').replace(/(\d)(?:st|nd|rd|th)\b/, '$1'));
  take(MONEY, facts.money);
  take(PERCENT, facts.percent, (s) => `${norm(s).replace(/[,\s]|%|percent|per cent/gi, '')}%`);
  take(NUMBER, facts.number, (s) => norm(s).toLowerCase().replace(/,/g, ''));
  for (const m of text.matchAll(/\b[a-z]+\b/gi)) {
    const n = NUMBER_WORDS[m[0].toLowerCase()];
    if (n) add(facts.number, String(n), m[0]);
  }

  // Proper nouns: capitalised words in mid-sentence, and camel-case or all-capital words anywhere.
  // Headings are often in title case, so a capital there proves nothing: a heading word counts
  // only if it is camel-case, all capitals, or also capitalised in mid-sentence in the body.
  const plain = text.replace(/[*_>|]/g, ' ');
  const re = /\b[A-Z][A-Za-z0-9]*(?:[-'\u2019][A-Za-z0-9]+)*(?:\s+(?:of|the|and|de|van|von)(?=\s+[A-Z])|[ \t]+[A-Z][A-Za-z0-9]*(?:[-'\u2019][A-Za-z0-9]+)*)*/g;
  const midCase = new Set();
  const candidates = [];
  const headingWords = [];
  for (const row of plain.split('\n')) {
    if (/^\s{0,3}#{1,6}\s/.test(row)) { headingWords.push(...row.replace(/^[\s#]+/, '').split(/[^A-Za-z0-9'\u2019-]+/).filter(Boolean)); continue; }
    for (const m of row.matchAll(re)) {
      const atStart = SENTENCE_START.test(row.slice(0, m.index));
      candidates.push({ name: m[0], atStart });
      if (!atStart) for (const w of m[0].split(/\s+/)) midCase.add(w);
    }
  }
  for (const w of headingWords) {
    if (/[a-z][A-Z]|^[A-Z][A-Z0-9]+$/.test(w) || midCase.has(w)) candidates.push({ name: w, atStart: false });
  }
  for (const { name, atStart } of candidates) {
    let words = name.split(/\s+/);
    if (atStart) {
      // The first word of a sentence is capitalised anyway. Keep it only if it is plainly a name:
      // seen capitalised elsewhere in mid-sentence, camel-case or all capitals, or followed at once
      // by another capitalised word ("Maria Okafor said") and not a common sentence opener.
      const first = words[0];
      const named = midCase.has(first) || /[a-z][A-Z]|^[A-Z0-9]{2,}$/.test(first) || (words.length > 1 && !OPENERS.test(first));
      if (!named) words = words.slice(1);
    }
    while (words.length && /^(?:of|the|and|de|van|von)$/.test(words[0])) words = words.slice(1);
    if (!words.length) continue;
    const kept = words.join(' ');
    if (/^(?:I|A|The|This|That|It|We|You|He|She|They|If|In|On|At|For|And|But|Or|So|To|No|Yes)$/.test(kept)) continue;
    add(facts.name, kept);
  }
  return facts;
}

const similarity = (a, b) => {
  if (a === b) return 1;
  const s = a.slice(0, 120); const t = b.slice(0, 120);
  const prev = Array.from({ length: t.length + 1 }, (_, i) => i);
  for (let i = 1; i <= s.length; i++) {
    let last = prev[0];
    prev[0] = i;
    for (let j = 1; j <= t.length; j++) {
      const tmp = prev[j];
      prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, last + (s[i - 1] === t[j - 1] ? 0 : 1));
      last = tmp;
    }
  }
  return 1 - prev[t.length] / Math.max(s.length, t.length, 1);
};

const KINDS = [['number', 'Numbers'], ['date', 'Dates'], ['money', 'Money'], ['percent', 'Percentages'], ['url', 'URLs'], ['code', 'Code'], ['name', 'Proper nouns'], ['quote', 'Quoted strings']];

/** Compare the facts of two texts. Returns { lost, altered, added, kept } with one entry per fact. */
export function compareFacts(beforeText, afterText) {
  const before = extractFacts(beforeText);
  const after = extractFacts(afterText);
  const afterFlat = norm(afterText);
  const afterLower = afterFlat.toLowerCase();
  const lost = []; const altered = []; const added = [];
  let kept = 0;
  for (const [kind] of KINDS) {
    const fresh = [...after[kind].entries()].filter(([k]) => !before[kind].has(k));
    const used = new Set();
    for (const [key, shown] of before[kind]) {
      let present = after[kind].has(key);
      // A name or quotation still counts if its words survive, even with the quote marks or emphasis gone.
      if (!present && kind === 'name') present = new RegExp(`(?<![A-Za-z0-9])${shown.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+')}(?![A-Za-z0-9])`).test(afterFlat);
      if (!present && kind === 'quote') present = afterLower.includes(key);
      if (!present && kind === 'code') present = afterFlat.includes(shown);
      if (present) { kept++; continue; }
      let best = null;
      for (const [k, s] of fresh) {
        if (used.has(k)) continue;
        const score = similarity(key, k);
        const floor = ['number', 'percent', 'money', 'date'].includes(kind) ? 0.3 : 0.7;
        if (score >= floor && (!best || score > best.score)) best = { k, s, score };
      }
      if (best) { used.add(best.k); altered.push({ kind, before: shown, after: best.s }); } else lost.push({ kind, text: shown });
    }
    for (const [k, s] of fresh) {
      if (used.has(k)) continue;
      added.push({ kind, text: s });
    }
  }
  return { lost, altered, added, kept };
}

/** Full comparison of two documents. */
const stem = (w) => w.toLowerCase().replace(/[^a-z0-9]/g, '').replace(/(?:ing|ed|es|s)$/, '');
const contentStems = (t) => (t.match(/[A-Za-z][A-Za-z'-]{3,}/g) || []).filter((w) => !_STOP.has(w.toLowerCase())).map(stem).filter((w) => w.length >= 3);
/**
 * Sentences of the before whose content words mostly do not appear anywhere in the after. Numbers and names are
 * checked by compareFacts; this catches a claim made in ordinary words that an edit removed whole.
 */
export function droppedSentences(beforeText, afterText) {
  const plain = (t) => String(t).replace(/^(?:`{3,}|~{3,})[^\n]*\n[\s\S]*?^(?:`{3,}|~{3,})\s*$/gm, ' ').replace(/^#{1,6}\s.*$/gm, ' ').replace(/[*_`>#]/g, ' ').replace(/^\s*[-+]\s+/gm, '');
  const have = new Set(contentStems(plain(afterText)));
  const out = [];
  for (const raw of _split(plain(beforeText))) {
    const sentence = (typeof raw === 'string' ? raw : raw.text || '').replace(/\s+/g, ' ').trim();
    const words = [...new Set(contentStems(sentence))];
    if (words.length < 4) continue;
    const kept = words.filter((w) => have.has(w)).length / words.length;
    if (kept < 0.4) out.push({ text: sentence.length > 160 ? `${sentence.slice(0, 157)}...` : sentence, kept: Math.round(kept * 100) });
  }
  return out;
}

export function compare(beforeText, afterText, opts = {}) {
  const a = analyse(beforeText, opts);
  const b = analyse(afterText, opts);
  const rules = RULE_IDS.filter((id) => a.counts[id] || b.counts[id])
    .map((id) => ({ rule: id, before: a.counts[id] || 0, after: b.counts[id] || 0 }));
  const metric = (label, key, get = (r) => r.stats[key]) => ({ label, before: get(a), after: get(b) });
  return {
    note: DISCLAIMER,
    metrics: [
      metric('Words', 'words'), metric('Sentences', 'sentences'), metric('Mean sentence length', 'meanWords'),
      metric('Longest sentence', 'longestWords'), metric('Sentences over 30 words', 'over30'),
      metric('Reading ease (Flesch)', 'readingEase'), metric('Grade (Flesch-Kincaid)', 'grade'),
      metric('Formula score', 'score', (r) => r.score.total),
    ],
    rules,
    added: newFindings(b.findings, a.findings),
    facts: compareFacts(beforeText, afterText),
    dropped: droppedSentences(beforeText, afterText),
  };
}

const pad = (s, n) => String(s ?? 'n/a').padEnd(n);
const delta = (x, y) => (typeof x === 'number' && typeof y === 'number' && x !== y ? `${y > x ? '+' : ''}${Math.round((y - x) * 10) / 10}` : '');

export function renderCompare(result, names = ['before', 'after']) {
  const { facts } = result;
  const out = [`compare: ${names[0]} -> ${names[1]}`, `  ${DISCLAIMER}`, ''];
  const ok = !facts.lost.length && !facts.altered.length;
  out.push(ok
    ? `  Facts: all ${facts.kept} kept. Nothing lost or altered.`
    : `  Facts: ${facts.lost.length} lost, ${facts.altered.length} altered, ${facts.kept} kept. Check each one below.`);
  out.push(result.added.length
    ? `  The edit added ${result.added.length} finding${result.added.length === 1 ? '' : 's'} that the before did not have.`
    : '  The edit added no new findings.');
  out.push('', `  ${pad('', 26)}${pad('before', 10)}${pad('after', 10)}change`);
  for (const m of result.metrics) out.push(`  ${pad(m.label, 26)}${pad(m.before, 10)}${pad(m.after, 10)}${delta(m.before, m.after)}`);
  if (result.rules.length) {
    out.push('', '  Findings by rule');
    for (const r of result.rules) out.push(`  ${pad(r.rule, 26)}${pad(r.before, 10)}${pad(r.after, 10)}${delta(r.before, r.after)}`);
  }
  const label = (kind) => KINDS.find((k) => k[0] === kind)[1];
  if (result.dropped && result.dropped.length) {
    out.push('', `  Sentences not carried over (${result.dropped.length}). Sort each: a slogan stays cut; a claim or a reason goes back in plain words.`);
    for (const d of result.dropped) out.push(`    "${d.text}"`);
  }
  if (facts.lost.length) {
    out.push('', '  Lost (in the before, not in the after)');
    for (const f of facts.lost) out.push(`    ${pad(label(f.kind), 15)} ${f.text}`);
  }
  if (facts.altered.length) {
    out.push('', '  Altered');
    for (const f of facts.altered) out.push(`    ${pad(label(f.kind), 15)} ${f.before}  ->  ${f.after}`);
  }
  if (facts.added.length) {
    out.push('', '  New in the after (check each is true and wanted)');
    for (const f of facts.added.slice(0, 40)) out.push(`    ${pad(label(f.kind), 15)} ${f.text}`);
    if (facts.added.length > 40) out.push(`    and ${facts.added.length - 40} more`);
  }
  if (result.added.length) {
    out.push('', '  Findings the edit added');
    for (const f of result.added.slice(0, 20)) out.push(`    line ${pad(f.line, 5)}${pad(f.rule, 24)} "${f.text}"`);
    if (result.added.length > 20) out.push(`    and ${result.added.length - 20} more`);
  }
  return out.join('\n');
}

const HELP = `compare.mjs: what an edit changed, and whether the facts survived.

  node compare.mjs <before> <after> [--json] [--terms <file>]

Shows words, sentence length, reading grade, score and each rule's count before and after,
lists findings the edit added, and checks that every number, date, money amount, percentage,
URL, code span, proper noun and quoted string in the before is still in the after.

Exit codes: 0 nothing lost, altered or added   1 something to check   2 usage error
`;

export function run(argv, { cwd = process.cwd() } = {}) {
  const paths = [];
  let json = false;
  let termsFile = null;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--json') json = true;
    else if (a === '--help' || a === '-h') return { code: 0, stdout: HELP, stderr: '' };
    else if (a === '--terms') termsFile = argv[++i];
    else if (a.startsWith('--')) return { code: 2, stdout: '', stderr: `Unknown option: ${a}\n\n${HELP}` };
    else paths.push(a);
  }
  if (paths.length !== 2) return { code: 2, stdout: '', stderr: `Give exactly two files: the before and the after.\n\n${HELP}` };
  let before; let after; let terms;
  try {
    before = readFileSync(resolve(cwd, paths[0]), 'utf8');
    after = readFileSync(resolve(cwd, paths[1]), 'utf8');
    if (termsFile) terms = parseTerms(readFileSync(resolve(cwd, termsFile), 'utf8'));
  } catch (err) {
    return { code: 2, stdout: '', stderr: `${err.message}\n` };
  }
  const result = compare(before, after, { terms });
  const code = result.facts.lost.length || result.facts.altered.length || result.added.length ? 1 : 0;
  return { code, stdout: `${json ? JSON.stringify(result, null, 2) : renderCompare(result, paths)}\n`, stderr: '' };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const res = run(process.argv.slice(2));
  if (res.stderr) process.stderr.write(res.stderr);
  if (res.stdout) process.stdout.write(res.stdout);
  process.exitCode = res.code;
}
