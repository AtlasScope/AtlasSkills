#!/usr/bin/env node
// compare.mjs: what an edit changed, in numbers, and whether the facts survived.
//
//   node compare.mjs <before> <after> [--tighten] [--json] [--terms <file>]
//
// Facts are the things an edit must not drop or change without the writer knowing:
// numbers, dates, money, percentages, URLs, code, proper nouns and quoted strings.
// Every one found in the before is looked for in the after. Exit 0 when nothing was
// lost or altered and the edit added no findings, 1 otherwise, 2 on a usage error.
//
// --tighten adds one gate, Shape, and it only fails when something is lost: a heading dropped, list
// items fewer, a code block changed, or a bold label whose words no longer appear anywhere. Adding
// headings or lists is allowed, and a label turned into a heading or lead-in passes. Length, long
// sentences, notes left in prose, added linking phrases, grown list items, sentences that end on a
// trailing "-ing" clause, labels that are no longer bold, runs of short subject-first sentences and one
// adverb leaned on through the passage are listed "to look at": places to read again, never failures.

import { splitSentences as _split } from './lib/readability.mjs';
import { STOPWORDS as _STOP } from './lib/tables.mjs';
import { existsSync, readFileSync, realpathSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { countWords as _count } from './lib/readability.mjs';
import { analyse, buildDoc, newFindings, parseTerms, DISCLAIMER, RULE_IDS } from './prose.mjs';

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
// A fenced code block, at the margin, indented inside a list item, or opened on the item's own line.
const FENCED = /^[ \t]*(?:(?:[-*+]|\d{1,9}[.)])[ \t]+)?(`{3,}(?=[^`\n]*\n)|~{3,})[^\n]*\n([\s\S]*?)^[ \t]*\1[`~]*[ \t]*$/gm;
const norm = (s) => s.replace(/\s+/g, ' ').trim();
const add = (map, key, shown) => { if (key && !map.has(key)) map.set(key, shown ?? key); };

/**
 * Pull the checkable facts out of a text. Returns a Map per kind: normalised key -> text as written.
 * Number words from two to ninety are read as numbers, so "three" and "3" are the same fact.
 */
export function extractFacts(source) {
  const facts = { code: new Map(), url: new Map(), quote: new Map(), date: new Map(), money: new Map(), percent: new Map(), number: new Map(), name: new Map() };
  let text = source.replace(/\r\n?/g, '\n');

  text = text.replace(FENCED, (m, fence, body) => { add(facts.code, norm(body)); return '\n'; });
  text = text.replace(/(`+)(?!`)(.+?)\1(?!`)/g, (m, t, body) => { add(facts.code, norm(body)); return ' \uE000 '; });
  text = text.replace(URL_RE, (m, target) => {
    const url = (target || m).replace(/[.,;:!?]+$/, '');
    add(facts.url, url);
    return target !== undefined ? ']' : ' \uE003 ';
  });
  // A bare enumeration marker is list structure, not a fact: "(1)", "(a)", "(iv)", "2)", or a number and
  // a full stop or bracket that opens a list item.
  text = text.replace(/(?<![\w)\]])\(\s*(?:\d{1,2}|[ivx]{1,4}|[a-z])\s*\)/gi, ' ');
  text = text.replace(/^([ \t]*(?:[-*+>][ \t]+)?)\d{1,2}[.)](?=[ \t])/gm, '$1');
  text = text.replace(/(?<=^|[\s])\d{1,2}\)(?=\s)/g, (m, off, whole) => {
    const before = whole.slice(whole.lastIndexOf('\n', off) + 1, off);
    return (before.match(/\(/g) || []).length > (before.match(/\)/g) || []).length ? m : ' ';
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

const SHOWN = 80;
/** The part of two code blocks to show: from just before the first character where they differ. */
const codeExcerpts = (a, b = '') => {
  let from = 0;
  if (b) while (from < a.length && a[from] === b[from]) from++;
  from = Math.max(0, Math.min(from, a.length, b.length || a.length) - 20);
  if (Math.max(a.length, b.length) <= SHOWN) from = 0;
  return [a, b].map((s) => `${from ? '\u2026' : ''}${s.slice(from, from + SHOWN)}`);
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
    const excerpts = kind === 'code' ? codeExcerpts : (...texts) => texts;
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
      if (best) {
        used.add(best.k);
        const [was, now] = excerpts(shown, best.s);
        altered.push({ kind, before: was, after: now });
      } else lost.push({ kind, text: excerpts(shown)[0] });
    }
    for (const [k, s] of fresh) {
      if (used.has(k)) continue;
      added.push({ kind, text: excerpts(s)[0] });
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
  const plain = (t) => String(t).replace(FENCED, ' ').replace(/^#{1,6}\s.*$/gm, ' ').replace(/[*_`>#]/g, ' ').replace(/^\s*[-+]\s+/gm, '');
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

// The checks for a `tighten`. Only Shape is a gate: the edit lost none of the original's headings, list
// items, label words or code blocks. Everything else is measured and listed to look at, because a script cannot
// tell a padded sentence from one that finished a note.
const LONG = 30;
const GROWTH = 1.1; // completing clipped notes costs words; more than a tenth is worth a look
const VERBS = 'add allow appear apply approve ask become borrow break bring build buy cache call carry change check cite close come contain cost count cover create cut decide delete depend differ do drop edit end exist explain fail fall feel fetch find fit fix follow get give go grow handle happen have help hide hold include join keep know label land lead leave lend let link list live load look lose make mark match mean measure meet move need offer open own pass pay point publish put reach read record remain remove render replace report require rest return rise run save say see seem sell send serve set ship show sit skip split stand start stay stop support take tell test try turn update use wait want work write invent attribute respect preserve state name credit avoid ensure describe enter sign treat expect prefer store sync lock unlock wrap copy paste install tap click play win compare rank rate score rely agree confirm verify prove review flag raise lower limit block share track watch draw pick choose select plan pull push merge deploy log sum equal exceed fund hire trade earn spend'.split(' ');
const VERB_FORMS = new Set(['is', 'are', 'was', 'were', 'be', 'been', 'being', 'am', 'has', 'had', 'does', 'did', 'done', 'can', 'could', 'will', 'would', 'should', 'must', 'may', 'might', 'shall', 'cannot', 'went', 'gone', 'made', 'kept', 'ran', 'got', 'gave', 'took', 'came', 'saw', 'knew', 'held', 'left', 'lost', 'met', 'paid', 'read', 'said', 'sent', 'sold', 'stood', 'told', 'wrote', 'written', 'built', 'bought', 'brought', 'found', 'fell', 'grew', 'led', 'lent', 'meant', 'rose', 'sat', 'shown', 'broke', 'hid']);
for (const v of VERBS) { VERB_FORMS.add(v); VERB_FORMS.add(`${v}s`); VERB_FORMS.add(v.endsWith('s') || v.endsWith('h') || v.endsWith('x') ? `${v}es` : v.endsWith('y') && !/[aeiou]y$/.test(v) ? `${v.slice(0, -1)}ies` : `${v}s`); }
/** A sentence with no finite verb the reader can find: a note, not a sentence. Rough on purpose; it only lists. */
const clipped = (text) => {
  const words = text.toLowerCase().match(/[a-z]+(?:['\u2019][a-z]+)?/g) || [];
  if (words.length < 2) return false;
  return !words.some((w) => VERB_FORMS.has(w) || /['\u2019](?:s|re|ve|ll|d|t|m)$/.test(w) || /(?:ed|ing)$/.test(w) && w.length > 4);
};
const LINKS = ['so', 'because', 'therefore', 'thus', 'since', 'hence', 'however', 'yet', 'too', 'also'];
const FILLER = ['that is because', 'this is because', 'this means', 'that means', 'which means', 'in other words', 'they also', 'it also', 'as well'];
const PERSONS = ['i', 'we', 'you', 'our', 'my', 'your'];
const clip = (t, n = 110) => (t.length > n ? `${t.slice(0, n - 3)}...` : t);
const countOf = (text, phrase) => (text.toLowerCase().match(new RegExp(`(?<![a-z'\u2019-])${phrase.replace(/\s+/g, '\\s+')}(?![a-z'\u2019-])`, 'g')) || []).length;

function sections(doc) {
  const out = [{ heading: '(opening)', words: 0 }];
  for (const u of doc.units) {
    if (u.type === 'heading') out.push({ heading: u.text.trim(), words: 0 });
    else out[out.length - 1].words += _count(u.text);
  }
  return out.filter((s, i) => i > 0 || s.words > 0);
}

const BOLD_LABEL = /^\s*(?:[-*+]\s+|\d+[.)]\s+)?(\*\*|__)([^*_\n]{1,80})\1/gm;
/** Bold labels at the start of a line or list item, markers and trailing punctuation stripped. */
const labels = (text) => [...text.replace(FENCED, '').matchAll(BOLD_LABEL)]
  .map((m) => m[2].replace(/[\s.:\u2014\u2013-]+$/, '').trim()).filter(Boolean);
/** The words of a label that must survive: all of them if it is one word, else its longest word of four or more letters. */
const labelKey = (label) => {
  const words = (label.toLowerCase().match(/[a-z0-9][a-z0-9'\u2019-]*/g) || []).map((w) => w.replace(/[-'\u2019]+$/, ''));
  if (words.length <= 1) return words;
  const long = words.filter((w) => w.length >= 4).sort((x, y) => y.length - x.length);
  return long.length ? [long[0]] : words;
};
const hasWord = (lower, word) => {
  const stem = word.length > 4 ? word.replace(/s$/, '') : word;
  return new RegExp(`(?<![a-z0-9])${stem.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`).test(lower);
};
const ING_STOP = new Set(['including', 'during', 'according', 'regarding', 'concerning', 'following', 'something', 'anything', 'nothing', 'everything', 'morning', 'evening', 'string', 'thing', 'king', 'ring', 'bring', 'spring']);
/** Sentences that run on into a trailing participial clause: ", making it...", ", allowing...". */
const trailingIng = (doc) => doc.sentences.filter((s) => {
  for (const m of s.text.matchAll(/,\s+([A-Za-z]+ing)\s/g)) {
    if (ING_STOP.has(m[1].toLowerCase())) continue;
    if (s.text.slice(0, m.index).split(/\s+/).filter(Boolean).length >= 4) return true;
  }
  return false;
}).map((s) => s.text.replace(/\s+/g, ' ').trim());

// How the edit sounds. Two patterns a careful reader hears and a fact check cannot: a run of short sentences of
// much the same length that each open on their subject, and one adverb leaned on through the passage. Both are
// located by line so the final pass can act on them, and both are listed only, never failed.
const RUN_MIN = 4; const RUN_SHORT = 16;
const NOT_SUBJECT = new Set('if when whenever because although though after before while since unless until once as so but and or yet still then however therefore also in on at for with by from to into under over during without within where here now only even just instead both either neither not no never'.split(' '));
/** Runs of RUN_MIN or more sentences in one paragraph, each 4 to RUN_SHORT words, each opening on its subject. */
export function choppyRuns(doc) {
  const runs = [];
  for (const [unit, list] of doc.byUnit) {
    if (unit.type !== 'paragraph') continue;
    let cur = [];
    const flush = () => {
      if (cur.length >= RUN_MIN) runs.push({ line: unit.line, sentences: cur.length, lengths: cur.map((s) => s.words), opens: cur.map((s) => s.text.replace(/^[^A-Za-z0-9]+/, '').split(/\s+/).slice(0, 2).join(' ')) });
      cur = [];
    };
    for (const s of list) {
      const first = (s.text.replace(/^[^A-Za-z]+/, '').split(/\s+/)[0] || '').toLowerCase().replace(/[^a-z']/g, '');
      const opensOnSubject = !NOT_SUBJECT.has(first) && !s.text.split(/\s+/).slice(0, 4).join(' ').includes(',');
      if (s.words >= 4 && s.words <= RUN_SHORT && opensOnSubject) cur.push(s); else flush();
    }
    flush();
  }
  return runs;
}
const CRUTCH = ['still', 'also', 'now', 'then', 'just', 'already', 'again', 'instead', 'currently', 'both', 'remain(?:s|ed)?', 'really', 'simply', 'actually', 'as well'];
const CRUTCH_MIN = 4;
/** Adverbs and status words used CRUTCH_MIN or more times, with the lines they are on. */
export function crutchWords(doc) {
  const out = [];
  const prose = doc.units.filter((u) => u.type !== 'heading');
  for (const w of CRUTCH) {
    const lines = []; let n = 0;
    for (const u of prose) { const k = countOf(u.text, w); if (k) { n += k; lines.push(u.line); } }
    if (n >= CRUTCH_MIN) out.push({ word: w.replace(/\(.*$/, ''), pattern: w, count: n, lines: [...new Set(lines)] });
  }
  return out;
}

/** The checks for a tightening edit. Returns { ok, length, shape, density, notes, filler, check }; ok follows shape only. */
export function tightenGates(beforeText, afterText) {
  const a = buildDoc(beforeText);
  const b = buildDoc(afterText);
  const sa = sections(a); const sb = sections(b);
  const grew = [];
  for (let i = 0; i < sa.length; i++) {
    const match = sa.length === sb.length ? sb[i] : sb.find((s) => s.heading.toLowerCase() === sa[i].heading.toLowerCase());
    if (match && match.words > sa[i].words) grew.push({ section: sa[i].heading, before: sa[i].words, after: match.words });
  }
  const length = { before: a.stats.words, after: b.stats.words, ok: b.stats.words <= Math.round(a.stats.words * GROWTH), longer: b.stats.words > a.stats.words, grew };

  const kind = (doc, type) => doc.units.filter((u) => u.type === type);
  // Shape only fails when something the reader scans by is lost. Adding headings or lists is allowed.
  const shape = [];
  const ha = kind(a, 'heading').length; const hb = kind(b, 'heading').length;
  if (hb < ha) shape.push({ what: 'headings', before: ha, after: hb, text: 'The edit dropped headings. Put them back.' });
  const la = kind(a, 'list'); const lb = kind(b, 'list');
  if (lb.length < la.length) shape.push({ what: 'list items', before: la.length, after: lb.length, text: 'A list became prose, or items were merged. Put the list back.' });
  const lost = []; let unbolded = 0;
  const editLower = afterText.toLowerCase();
  const boldSpans = [...afterText.matchAll(/(\*\*|__)([^*_\n]+?)\1/g)].map((m) => m[2].toLowerCase());
  const labelList = labels(beforeText);
  for (const label of labelList) {
    const key = labelKey(label);
    if (!key.length) continue;
    if (!key.every((w) => hasWord(editLower, w))) { lost.push(label); continue; }
    if (!boldSpans.some((span) => key.every((w) => hasWord(span, w)))) unbolded++;
  }
  if (lost.length) shape.push({ what: 'label words', before: labelList.length, after: labelList.length - lost.length, text: `Labels whose words are gone: ${lost.map((l) => `"${l}"`).join(', ')}. A label may be reworded or made a heading, but its key word stays.` });
  if (b.stats.codeBlocks !== a.stats.codeBlocks) shape.push({ what: 'code blocks', before: a.stats.codeBlocks, after: b.stats.codeBlocks, text: 'Code blocks must be kept exactly.' });
  const stems = (u) => new Set(contentStems(u.text));
  const grewItems = [];
  const afterItems = lb.map((u) => ({ u, set: stems(u), words: _count(u.text) }));
  for (const u of la) {
    const mine = [...stems(u)];
    if (!mine.length) continue;
    let best = null;
    for (const c of afterItems) {
      const share = mine.filter((w) => c.set.has(w)).length / mine.length;
      if (share >= 0.6 && (!best || share > best.share)) best = { ...c, share };
    }
    const words = _count(u.text);
    if (!best) continue;
    const sentencesBefore = (a.byUnit.get(u) || []).length; const sentencesAfter = (b.byUnit.get(best.u) || []).length;
    const paragraph = sentencesAfter >= 3 && sentencesAfter > sentencesBefore;
    if (paragraph || (best.words > words + 2 && best.words > words * 1.1)) grewItems.push({ line: best.u.line, before: words, after: best.words, sentencesBefore, sentencesAfter, paragraph, text: clip(best.u.text) });
  }

  const density = [];
  for (const s of b.sentences) {
    const semis = (s.text.match(/;/g) || []).length;
    const commas = (s.text.match(/,/g) || []).length;
    const run = commas >= 5 && s.words >= 24;
    if (s.words > LONG || semis >= 2 || run) density.push({ line: s.unit.line, words: s.words, semicolons: semis, ...(run && s.words <= LONG && semis < 2 ? { run: commas } : {}), text: clip(s.text) });
  }

  const reference = (u) => u.type === 'list' && /^\s*(?:\uE000|\*\*|__)/.test(u.text);
  const notes = (doc) => doc.sentences.filter((s) => !reference(s.unit) && !s.unit.header && (clipped(s.text) || /(?<![\w/.])[a-z]{3,}\/[a-z]{3,}(?![\w/.])/i.test(s.text)));
  const notesA = notes(a); const notesB = notes(b);
  const clippedLeft = notesB.map((s) => ({ line: s.unit.line, inList: s.unit.type === 'list', text: clip(s.text, 90) }));
  const openers = [];
  for (const list of b.byUnit.values()) {
    for (let i = 1; i < list.length; i++) {
      const head = (t) => t.toLowerCase().split(/\s+/).slice(0, 2).join(' ');
      if (list[i].words > 2 && list[i - 1].words > 2 && head(list[i].text) === head(list[i - 1].text)) openers.push({ line: list[i].unit.line, text: clip(list[i].text, 60) });
    }
  }
  const flat = (t) => t.replace(/\s+/g, ' ');
  const afterFlat = flat(afterText);
  const untouched = a.sentences.filter((s) => s.words >= 25 && afterFlat.includes(flat(s.text)))
    .map((s) => ({ words: s.words, text: clip(s.text) }));
  const plainA = a.units.map((u) => u.text).join('\n'); const plainB = b.units.map((u) => u.text).join('\n');
  const fresh = (list, onlyIfNew) => list.map((w) => ({ word: w, before: countOf(plainA, w), after: countOf(plainB, w) }))
    .filter((x) => (onlyIfNew ? x.before === 0 && x.after > 0 : x.after > x.before));
  const same = a.sentences.filter((s) => s.words >= 4 && afterFlat.includes(flat(s.text))).length;
  const total = a.sentences.filter((s) => s.words >= 4).length;
  const filler = fresh(FILLER, false);
  const ingA = trailingIng(a); const ingB = trailingIng(b);
  const ingAdded = ingB.length > ingA.length ? ingB.filter((t) => !ingA.includes(t)).slice(0, 5).map((t) => clip(t, 80)) : [];
  const runsA = choppyRuns(a);
  const choppy = choppyRuns(b).map((r) => ({ ...r, inOriginal: runsA.some((x) => x.sentences >= RUN_MIN && x.opens[0] === r.opens[0]) }));
  const crutch = crutchWords(b).map((c) => ({ ...c, before: countOf(plainA, c.pattern) })).filter((c) => c.count >= c.before);
  const check = { unbolded, trailingIng: { before: ingA.length, after: ingB.length, added: ingAdded }, grewItems, choppy, crutch, links: fresh(LINKS.filter((w) => !FILLER.includes(w)), false), persons: fresh(PERSONS, true), untouched, openers, unchanged: { same, total } };
  const notesGate = { before: notesA.length, after: notesB.length, left: clippedLeft, ok: !clippedLeft.some((c) => !c.inList) };

  return { ok: !shape.length, length, shape, density, notes: notesGate, filler, check };
}

export function renderGates(g) {
  const out = ['', `  Tighten checks: ${g.ok ? 'all clear' : 'NOT CLEAR. Fix the edit and run this again.'}`];
  out.push(`  Shape    ${g.shape.length ? 'FAIL' : 'clear'}`);
  for (const s of g.shape) out.push(`             ${s.what}: ${s.before} -> ${s.after}. ${s.text}`);
  const { grewItems, links, persons, untouched, openers, unchanged, unbolded, trailingIng: ing } = g.check;
  out.push('  To look at (not failures)');
  const over = g.length.after > Math.round(g.length.before * GROWTH);
  out.push(`             length: ${g.length.before} -> ${g.length.after} words${over ? '. More than a tenth longer: find what was added beyond turning notes into sentences.' : ''}`);
  for (const s of g.length.grew) out.push(`               grew: "${clip(s.section, 50)}" ${s.before} -> ${s.after} words`);
  out.push(`             ${unchanged.same} of ${unchanged.total} sentences are word for word as the original.${unchanged.total && unchanged.same / unchanged.total > 0.6 ? ' That is a light edit: make sure nothing a reader trips on was left.' : ''}`);
  if (g.density.length) {
    out.push(`             long sentences (${g.density.length}): read each; split the ones you trip on.`);
    for (const s of g.density) out.push(`               line ${s.line}, ${s.words} words${s.semicolons >= 2 ? `, ${s.semicolons} semicolons` : ''}${s.run ? `, ${s.run} commas` : ''}: "${s.text}"`);
  }
  if (g.notes.left.length) {
    out.push(`             notes left in prose (${g.notes.before} -> ${g.notes.after}): say each as a sentence if a reader would stumble.`);
    for (const c of g.notes.left.slice(0, 12)) out.push(`               line ${c.line}${c.inList ? ' (list item)' : ''}: "${c.text}"`);
  }
  if (unbolded) out.push(`             bold labels no longer bold: ${unbolded}. Fine when the label became a heading or a lead-in.`);
  if (ing.added.length) {
    out.push(`             sentences that end on a trailing "-ing" clause (${ing.before} -> ${ing.after}): a second sentence or "and" is often plainer.`);
    for (const t of ing.added) out.push(`               "${t}"`);
  }
  if (g.filler.length) out.push(`             added linking phrases: ${g.filler.map((x) => `"${x.word}" (${x.before} -> ${x.after})`).join(', ')}. The original did without; keep only a link the original states.`);
  if (grewItems.length) {
    out.push('             list items that grew: fine when a note became one sentence. An item of three or more sentences is a paragraph now; bring it back to scanning length.');
    for (const s of grewItems) out.push(`               line ${s.line}, ${s.before} -> ${s.after} words${s.paragraph ? `, ${s.sentencesBefore} -> ${s.sentencesAfter} sentences` : ''}: "${s.text}"`);
  }
  if (g.check.choppy.length) {
    out.push('             runs of short sentences that each open on their subject (choppy): join two that share a subject, or open one on its condition or time.');
    for (const r of g.check.choppy) out.push(`               line ${r.line}, ${r.sentences} sentences of ${r.lengths.join(', ')} words${r.inOriginal ? ', as in the original' : ''}: ${r.opens.map((o) => `"${o}"`).join(', ')}`);
  }
  if (g.check.crutch.length) out.push(`             one word leaned on: ${g.check.crutch.map((c) => `"${c.word}" ${c.before} -> ${c.count}, lines ${c.lines.join(', ')}`).join('; ')}. Keep it where it carries meaning; elsewhere use a word that means the same, or drop it if nothing is lost.`);
  if (openers.length) out.push(`             sentences that open like the one before (choppy): ${openers.map((o) => `line ${o.line} "${o.text}"`).join('; ')}`);
  if (links.length) out.push(`             linking words added: ${links.map((x) => `${x.word} (${x.before} -> ${x.after})`).join(', ')}. Keep only a link the original states.`);
  if (persons.length) out.push(`             persons the original never used: ${persons.map((x) => x.word).join(', ')}. Take them out unless the original names that actor.`);
  if (untouched.length) {
    out.push('             long sentences left word for word. Read each aloud; if you trip, it needs the edit:');
    for (const s of untouched) out.push(`               ${s.words} words: "${s.text}"`);
  }
  return out.join('\n');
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
    ...(opts.tighten ? { gates: tightenGates(beforeText, afterText) } : {}),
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
  if (result.gates) out.push(renderGates(result.gates));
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

  node compare.mjs <before> <after> [--tighten] [--json] [--terms <file>]

Shows words, sentence length, reading grade, score and each rule's count before and after,
lists findings the edit added, and checks that every number, date, money amount, percentage,
URL, code span, proper noun and quoted string in the before is still in the after.

--tighten adds one check an edit must clear: Shape, which fails only when something is lost: a
heading dropped, fewer list items, a code block changed, or a bold label whose words (its longest
word, if it has several) no longer appear anywhere. Adding headings or lists is allowed, and a label
made into a heading or lead-in passes. It also lists, under "To look at (not failures)", the change
in length, sentences over 30 words, clipped notes left in prose, linking phrases the edit added,
list items that grew (with their sentence counts), labels that are no longer bold, sentences the
edit ended on a trailing "-ing" clause, runs of four or more short sentences that each open on their
subject, and an adverb or status word ("still", "also", "remains") used four or more times. Those are places to read again, not failures. Give the original as both files to list what it has itself.

Exit codes: 0 nothing lost, altered or added   1 something to check   2 usage error
With --tighten, a long sentence the edit added is listed to look at and does not change the exit code.
`;

export function run(argv, { cwd = process.cwd() } = {}) {
  const paths = [];
  let json = false;
  let tighten = false;
  let termsFile = null;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--json') json = true;
    else if (a === '--tighten') tighten = true;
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
  const result = compare(before, after, { terms, tighten });
  // Under --tighten a long sentence is something to look at, not a failure, so it does not set the exit code.
  const blocking = result.added.filter((f) => !(tighten && f.rule === 'long-sentence'));
  const code = result.facts.lost.length || result.facts.altered.length || blocking.length || (result.gates && !result.gates.ok) ? 1 : 0;
  return { code, stdout: `${json ? JSON.stringify(result, null, 2) : renderCompare(result, paths)}\n`, stderr: '' };
}

if (existsSync(process.argv[1] ?? '') && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const res = run(process.argv.slice(2));
  if (res.stderr) process.stderr.write(res.stderr);
  if (res.stdout) process.stdout.write(res.stdout);
  process.exitCode = res.code;
}
