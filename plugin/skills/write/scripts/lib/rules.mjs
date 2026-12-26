// The rule table. One entry per rule:
//   id, group, name, severity ('fix' | 'question' | 'info'), weight (how much a reader notices one),
//   why (one sentence, with its source), fix, pattern (what is matched), guard (what is not), detect(doc).
// references/rules.md documents the same ids; a test keeps the two in step.

import { CODE, MASK, URL, lineAt, straighten } from './markdown.mjs';
import { tokens } from './readability.mjs';
import {
  IRREGULAR_PARTICIPLES, KNOWN_ACRONYMS, NOMINALS, NOT_PARTICIPLES, PLAIN_WORDS, SPELLING,
  SPELLING_NEUTRAL, STOPWORDS, STYLE_VOCAB, SYNONYM_SETS,
} from './tables.mjs';

export const GROUPS = [
  ['formula', 'Formula patterns', 'A reader who spots the pattern stops reading the sentence.'],
  ['readability', 'Hard sentences', 'Long sentences make the reader hold too much at once.'],
  ['plain', 'Plain language', 'A shorter word or a verb says the same thing sooner.'],
  ['words', 'Filler words', 'Words that add emphasis or polish and no information.'],
  ['rhythm', 'Rhythm', 'Sameness of length or opening reads as a template.'],
  ['consistency', 'Questions about consistency', 'Each of these may be deliberate. Decide, then make it uniform.'],
  ['notes', 'Notes', 'Reported for information. Not counted as findings.'],
];

const PROSE = new Set(['paragraph', 'list', 'cell']);
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const snip = (text, index, length, pad = 45) => {
  let a = Math.max(0, index - pad);
  let b = Math.min(text.length, index + length + pad);
  while (a > 0 && /\S/.test(text[a - 1])) a--;
  while (b < text.length && /\S/.test(text[b])) b++;
  const body = text.slice(a, b).replace(/[\uE000-\uE003]/g, (c) => (c === CODE ? '`code`' : c === URL ? '(link)' : '')).trim();
  return (a > 0 ? '\u2026' : '') + body + (b < text.length ? '\u2026' : '');
};
const shown = (s) => s.replace(/[\uE000-\uE003]/g, (c) => (c === CODE ? '`code`' : c === URL ? '(link)' : '')).trim();
const hit = (unit, index, length, extra = {}) => ({
  line: lineAt(unit, index),
  text: shown(unit.text.slice(index, index + length)),
  context: snip(unit.text, index, length),
  ...extra,
});
const firstWords = (s, n = 12) => {
  const parts = shown(s).split(/\s+/);
  return parts.length > n ? `${parts.slice(0, n).join(' ')}\u2026` : parts.join(' ');
};

/** Scan the masked text of every unit in scope with one regex. */
function scan(doc, re, { types = PROSE, skip, extra } = {}) {
  const out = [];
  for (const unit of doc.units) {
    if (!types.has(unit.type)) continue;
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(unit.masked))) {
      if (m[0].length === 0) { re.lastIndex++; continue; }
      if (skip && skip(m, unit)) continue;
      out.push(hit(unit, m.index, m[0].length, extra ? extra(m, unit) : {}));
    }
  }
  return out;
}

/** Scan the start of every sentence. */
function scanStarts(doc, re, { types = PROSE, skip, extra } = {}) {
  const out = [];
  for (const s of doc.sentences) {
    if (!types.has(s.unit.type)) continue;
    const m = re.exec(s.masked);
    if (!m || (skip && skip(m, s))) continue;
    out.push(hit(s.unit, s.start + m.index, m[0].length, extra ? extra(m, s) : {}));
  }
  return out;
}

const after = (unit, m, n = 40) => unit.masked.slice(m.index + m[0].length, m.index + m[0].length + n);
const before = (unit, m, n = 40) => unit.masked.slice(Math.max(0, m.index - n), m.index);

// ---------------------------------------------------------------- formula

const BE_NOT = "(?:is|are|was|were|it's|that's|this is|'s|'re)\\s+not|isn't|aren't|wasn't|weren't";
const DENIED = [
  // "not X but Y", "is not just X, but Y"
  new RegExp(`(?:\\b(?:${BE_NOT})|(?<=^|[.;:!?]\\s)not)\\s+(?:just\\s+|only\\s+|merely\\s+|simply\\s+)?(?:about\\s+)?(?:[\\w'\u2019-]+\\s+){0,7}?[\\w'\u2019-]+,?\\s+but\\s+(?:rather\\s+|instead\\s+)?[\\w'\u2019-]+`, 'gi'),
  // "isn't about X. It's about Y"
  new RegExp(`\\b(?:${BE_NOT}|not)\\s+(?:just\\s+|only\\s+|merely\\s+|really\\s+)?about\\s+[^.!?;]{1,60}[.;,\u2014\u2013-]\\s*(?:(?:it|this|that|they)(?:'s|'re|\\s+is|\\s+are|\\s+was)\\s+)?(?:really\\s+)?about\\b`, 'gi'),
  // "isn't just X. It's Y" and "This isn't X, it's Y"
  new RegExp(`\\b(?:${BE_NOT})\\s+(?:just|only|merely|simply)\\s+[^.!?;]{1,60}[.;,]\\s+(?:it|this|that|they)(?:'s|'re|\\s+is|\\s+are|\\s+was)\\b`, 'gi'),
  new RegExp(`\\b(?:${BE_NOT})\\s+(?:[\\w'\u2019-]+\\s+){0,5}?[\\w'\u2019-]+(?:,|;|\\s[\u2014\u2013-])\\s*(?:it|this|that|they)(?:'s|'re|\\s+is|\\s+are)\\s+(?!not\\b)[\\w'\u2019-]+`, 'gi'),
  // "It's not X. It's Y."
  /\b(?:it|this|that)(?:'s|\s+is)\s+not\s+(?:[\w'\u2019-]+\s+){0,5}?[\w'\u2019-]+[.;]\s+(?:it|this|that)(?:'s|\s+is)\s+(?!not\b)[\w'\u2019-]+/gi,
  // "less X, more Y"
  /\bless\s+(?!than\b)(?:of\s+)?(?:an?\s+)?[\w'\u2019-]+(?:\s+[\w'\u2019-]+){0,3}?(?:,|;|\s+and)\s+more\s+(?!than\b)(?:of\s+)?(?:an?\s+)?[\w'\u2019-]+/gi,
  /\bmore\s+(?!than\b)(?:of\s+)?(?:an?\s+)?[\w'\u2019-]+(?:\s+[\w'\u2019-]+){0,3}?(?:,|;|\s+and)\s+less\s+(?!than\b)(?:of\s+)?(?:an?\s+)?[\w'\u2019-]+/gi,
];
const BUT_NEW_CLAUSE = /\bbut\s+(?:rather\s+|instead\s+)?(?:also|only|still|will|would|can|could|should|may|might|must|has|have|had|does|do|did|is|are|was|were|we|i|you|they|he|she|it|there|that|this|if|when|not|no)$/i;

function deniedContrast(doc) {
  const out = [];
  const seen = new Set();
  for (const re of DENIED) {
    for (const f of scan(doc, re, {
      skip: (m) => /\bnot only\b/i.test(m[0]) || BUT_NEW_CLAUSE.test(m[0]) || /\d/.test(m[0]),
    })) {
      const key = `${f.line}:${f.text.slice(0, 12)}`;
      if (!seen.has(key)) { seen.add(key); out.push(f); }
    }
  }
  return out;
}

const STAGED = /^(?:(?:so,?\s+|now,?\s+|ok(?:ay)?,?\s+|well,?\s+|look,?\s+)?(?:here(?:'s| is) the (?:thing|deal|kicker|catch|truth|reality|secret)|let(?:'s| us) (?:dive|dig|jump|get) (?:right |straight )?(?:in|into|started)|let(?:'s| us) (?:be (?:honest|clear|real)|face it|unpack|break (?:it|this|that) down|take a (?:closer |deeper )?look)|in today's\b|in (?:the|our|an?|this) (?:ever-\w+|fast-paced|modern|digital|rapidly \w+)(?: \w+)? (?:world|age|era|landscape)|in a world (?:where|of)|picture this|imagine (?:this|a world)|ever wonder(?:ed)?|have you ever|the truth is|the reality is|let me (?:explain|be clear|tell you)|buckle up|now more than ever|welcome to the (?:world|future|age)))/i;

const SIGNPOST = /\b(?:it(?:'s| is) (?:worth|important|crucial|essential|interesting|useful|helpful) (?:to )?(?:noting|note|mention(?:ing)?|point(?:ing)? out|remember(?:ing)?|highlight(?:ing)?|emphasi[sz](?:e|ing)|stress(?:ing)?|recogni[sz](?:e|ing))(?: that)?|it should be (?:noted|mentioned|emphasi[sz]ed|pointed out|stressed)(?: that)?|it bears (?:repeating|mentioning|noting)|as (?:i |we )?(?:mentioned|noted|discussed|stated|said) (?:earlier|above|before|previously)|needless to say|it goes without saying|(?:i|we) (?:want|would like|'d like) to (?:point out|note|mention|emphasi[sz]e|highlight)|in this (?:article|post|guide|essay|piece),? (?:we|i)(?:'ll| will| are going to)|this (?:article|post|essay|piece) (?:will )?(?:explores?|covers?|discuss(?:es)?|looks? at|walks? (?:you )?through)|that being said|having said that|with that (?:said|in mind|out of the way)|first and foremost|last but not least|without further ado)\b/gi;

const CLOSER = /^(?:(?:in conclusion|to conclude|in summary|to summari[sz]e|to sum up|in sum|in closing|to wrap up|wrapping up|all in all|all things considered|in a nutshell|long story short|when all is said and done|simply put|put simply)\b[,:]?|(?:ultimately|overall|in short|in essence|in the end|at the end of the day),|the (?:bottom line|(?:key |main |big )?takeaway)(?: here)?(?: is|:))/i;
const END_OF_DAY = /(?<=,\s)at the end of the day,/gi;

const REVEAL = /^(?:(?:the|my|our|one|a|an|this|that|its|their|your|and the|but the)\s+)?(?:[\w'\u2019-]+\s+){0,2}?(?:results?|answer|truth|catch|problem|reason|lesson|takeaway|upshot|point|difference|secret|key|kicker|twist|verdict|bottom line|outcome|solution|trick|best part|worst part|good news|bad news|short version|punchline|reality|irony)(?:\s+here)?:\s+(?=\S)/i;

const RANGE = [
  /\b(?:everything|anything|everyone|all|ranging|spanning)\s+from\s+([^.,;:!?]{2,40}?)\s+to\s+([^.,;:!?]{2,40}?)(?=[.,;:!?]|\s+(?:and|is|are|was|were|can|will)\b|$)/gi,
  /(?<=^|[.!?]\s)from\s+([^.,;:!?]{2,40}?)\s+to\s+([^.,;:!?]{2,40}?),/gi,
];
const LITERAL_RANGE = /\d|[\uE000\uE003]|\b(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|january|february|march|april|may|june|july|august|september|october|november|december|morning|evening|night|noon|start|end|beginning|finish|top|bottom|left|right|north|south|east|west|here|there|a|z|first|last)\b/i;

const HEDGE = /\b(?:(?<!not\s|n't\s|cannot\s)(?:may|might|could|can|would)\s+(?:potentially|possibly|perhaps|maybe|conceivably|arguably|theoretically)|(?:potentially|possibly|perhaps|maybe|arguably)\s+(?:may|might|could)|(?:seems?|appears?)\s+to\s+(?:suggest|indicate|imply)|(?:may|might|could)\s+(?:seem|appear)\s+to|(?:probably|likely|possibly|perhaps)\s+(?:somewhat|a bit|kind of|sort of)|(?:somewhat|fairly|rather)\s+(?:possibly|potentially)|it (?:could|might|may) be (?:argued|said|suggested) that|(?:i|we) (?:think|believe|feel) (?:that )?(?:maybe|perhaps|possibly|probably))\b/gi;

const INTENSIFIER = /\b(?:truly|really|honestly|genuinely|very|extremely|incredibly|absolutely|totally|literally|frankly|undeniably|undoubtedly|to be honest|in all honesty|quite frankly)\b/gi;
const VERY_DETERMINER = /^\s+(?:first|last|same|end|beginning|top|bottom|least|best|start|next|thing|moment|day|nature|idea|fact|edge|heart|core|purpose|one|reason|act|word|few|people|person|file|line|page)\b/i;

const SALES = /\b(?:seamless(?:ly)?|powerful|robust|unlock(?:s|ed|ing)?|elevat(?:e|es|ing)|game[- ]chang(?:ing|er|ers)|cutting[- ]edge|state[- ]of[- ]the[- ]art|world[- ]class|best[- ]in[- ]class|next[- ]level|revolutionary|revolutioni[sz](?:e|es|ed|ing)|supercharg(?:e|es|ed|ing)|turbocharg(?:e|es|ed|ing)|effortless(?:ly)?|blazing(?:ly)? fast|lightning[- ]fast|empower(?:s|ed|ing)?|transformative|unparalleled|unmatched|one-stop|look no further|take (?:your |the |\w+ )?\w+ to the next level)\b/gi;
const salesGuard = (m, unit) => {
  const w = m[0].toLowerCase();
  if (w === 'robust') return /^\s+(?:to|against|standard errors|regression|estimat|statistic|optimi[sz]ation)\b/i.test(after(unit, m));
  if (w.startsWith('unlock')) return /^\s+(?:the |your |a |an )?(?:door|phone|device|screen|account|file|mutex|lock|bootloader|wallet|keychain|vault|car|pdf|sim|achievement)/i.test(after(unit, m));
  if (w.startsWith('elevat')) return /^\s+(?:privileges?|permissions?|access|rights)\b/i.test(after(unit, m));
  return false;
};

const VAGUE = /\b(?:(?:studies|research|surveys|reports|evidence|statistics|polls|science)\s+(?:shows?|suggests?|indicates?|finds?|found|confirms?|proves?|demonstrates?|reveals?|(?:has|have) (?:shown|found|suggested|confirmed))|(?:experts?|scientists|researchers|analysts|critics|observers|many (?:people|experts|researchers)|some (?:people|experts|researchers|critics)|most (?:people|experts))\s+(?:say|says|agree|believe|argue|claim|suggest|warn|think|estimate|predict|recommend)|it (?:is|has been) (?:widely|generally|commonly|often|well) (?:known|believed|accepted|said|recogni[sz]ed|understood|reported|argued|established)|it has been (?:shown|said|argued|suggested|reported|demonstrated)|according to (?:studies|research|experts|sources|reports))\b/gi;
const SOURCE_NEAR = /[\uE002\uE003]|\([^()]*\b(?:1[89]|20)\d{2}[a-z]?\)|\[\d+\]|\bet al\b|\b(?:1[89]|20)\d{2}\b/;
const SPECIFIC_REFERENT = /\b(?:this|that|these|those|our|my|their|his|her|its|the same|the above|the following|the|two|three|four|five|six|\d+)\s+$/i;

const TRIAD = /\b((?:an?\s|the\s|more\s)?[A-Za-z'\u2019-]+),\s((?:an?\s|the\s|more\s)?[A-Za-z'\u2019-]+),?\s(?:and|or)\s((?:an?\s|the\s|more\s)?[A-Za-z'\u2019-]+)\b/g;
// Endings of abstract nouns and adjectives. A list of three concrete things is an inventory;
// a list of three qualities is usually there for the beat.
const ABSTRACT = /(?:ity|ness|tion|sion|ment|ance|ence|ency|ancy|ism|ful|ive|able|ible|ous|ical|less|ant|ent|ship|dom)$/i;

function triads(doc) {
  const found = scan(doc, TRIAD, {
    skip: (m, unit) => {
      if (/,\s*$/.test(unit.masked.slice(0, m.index))) return true; // part of a longer list
      const items = [m[1], m[2], m[3]].map((x) => x.replace(/^(?:an?|the|more)\s/i, ''));
      if (/[A-Z]/.test(items[1]) || /[A-Z]/.test(items[2])) return true; // names are real items
      return items.filter((x) => ABSTRACT.test(x)).length < 2; // concrete things are an inventory
    },
  });
  const per1000 = (found.length * 1000) / Math.max(doc.words, 500);
  // Flag only when it recurs: at least two, and more than two per 1,000 words.
  return found.length >= 2 && per1000 > 2 ? found : [];
}

function restatingCloser(doc) {
  const out = [];
  const content = (s) => new Set(tokens(s.toLowerCase()).map((t) => t.word)
    .filter((w) => w.length > 2 && !STOPWORDS.has(w)).map((w) => w.replace(/(?:ing|ed|es|s)$/, '')));
  for (const unit of doc.units) {
    if (unit.type !== 'paragraph') continue;
    const ss = doc.byUnit.get(unit) || [];
    if (ss.length < 3) continue;
    const last = ss[ss.length - 1];
    if (/\?\s*$/.test(last.text)) continue;
    const firstClause = ss[0].masked.split(/[,;:\u2014]/)[0];
    const a = content(firstClause.split(/\s+/).length >= 4 ? firstClause : ss[0].masked);
    const b = content(last.masked);
    if (a.size < 3) continue;
    let shared = 0;
    for (const w of a) if (b.has(w)) shared++;
    if (shared / a.size >= 0.6) {
      out.push(hit(unit, last.start, last.end - last.start, { text: firstWords(last.text, 14), note: `repeats the paragraph's opening: "${firstWords(ss[0].text, 8)}"` }));
    }
  }
  return out;
}

function questionAnswer(doc) {
  const out = [];
  const ANSWER = /^(?:it's|it is|because|simple|simply|the answer|yes|no|not (?:really|quite|exactly|necessarily)|absolutely|exactly|turns out|in short|by)\b/i;
  for (const unit of doc.units) {
    if (unit.type !== 'paragraph') continue;
    const ss = doc.byUnit.get(unit) || [];
    for (let i = 0; i + 1 < ss.length; i++) {
      const q = ss[i];
      const a = ss[i + 1];
      if (!/\?["'\u201D\u2019)]*$/.test(q.masked) || /\?["'\u201D\u2019)]*$/.test(a.masked)) continue;
      if (q.words > 12 || q.masked.includes(MASK)) continue;
      // A real question to the reader that routes them ("Do you use Windows? Run the installer.") is not staged.
      if (/^(?:do|does|did|are|is|have|has|can|could|would|will|should|need)\s+(?:you|your)\b/i.test(q.masked)) continue;
      if (a.words <= 8 || ANSWER.test(a.masked)) {
        out.push(hit(unit, q.start, a.end - q.start, { text: `${shown(q.text)} ${firstWords(a.text, 8)}` }));
      }
    }
  }
  return out;
}

function emDashes(doc) {
  const re = /\u2014|(?<=\s)--(?=\s)|(?<=\s)\u2013(?=\s)/g;
  const found = scan(doc, re, { skip: (m, unit) => unit.text.trim().length <= 2, extra: (m, unit) => ({ text: snip(unit.text, m.index, m[0].length, 18) }) });
  const per1000 = (found.length * 1000) / Math.max(doc.words, 500);
  doc.stats.dashesPer1000 = Math.round(per1000 * 10) / 10;
  return found.length >= 3 && per1000 > 5 ? found : [];
}

function boldLabels(doc) {
  const out = [];
  let run = [];
  const close = () => {
    if (run.length >= 3) {
      out.push({ line: run[0].line, text: run.map((u) => `**${u.label}**`).slice(0, 4).join(', ') + (run.length > 4 ? ', \u2026' : ''), context: `${run.length} items in a row open with a bold label`, count: run.length });
    }
    run = [];
  };
  for (const unit of doc.units) {
    if (unit.type === 'cell') continue;
    if (unit.label && !unit.label.includes('`')) run.push(unit);
    else close();
  }
  close();
  // A bold question used as a paragraph label ("**Why now?** Costs rose.") is question-then-answer set in bold.
  for (const unit of doc.units) {
    if (unit.type !== 'paragraph') continue;
    if (unit.boldQuestion) out.push({ line: unit.line, text: `**${unit.boldQuestion}**`, context: 'a bold question used as a label' });
  }
  return out;
}

function headings(doc, test, note) {
  const out = [];
  for (const unit of doc.units) {
    if (unit.type !== 'heading') continue;
    const r = test(unit);
    if (r) out.push({ line: unit.line, text: shown(unit.text), context: note });
  }
  return out;
}
const EMOJI = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}]|(?<=^|\s):[a-z0-9_+-]{2,}:(?=\s|$)/u;
const MINOR = new Set('a an the and or but nor for so yet of to in on at by with from as into via per vs is are be'.split(' '));
function isTitleCase(unit) {
  const words = unit.text.split(/\s+/).filter((w) => /[A-Za-z]/.test(w));
  if (words.length < 4 || /[,:]/.test(unit.text)) return false; // a list of names or a label is not a title
  const major = words.slice(1).filter((w) => {
    const bare = w.replace(/[^A-Za-z]/g, '');
    return bare.length >= 4 && !MINOR.has(bare.toLowerCase()) && !/^[A-Z0-9]+$/.test(bare) && !/[a-z][A-Z]/.test(bare);
  });
  // Guard: fewer than three checkable words is a name or a short label, not a pattern.
  return major.length >= 3 && major.every((w) => /^[^A-Za-z]*[A-Z]/.test(w));
}

// ---------------------------------------------------------------- plain language

const plainMap = new Map();
const plainRe = new RegExp(`\\b(?:${PLAIN_WORDS.map(([from, to, kind]) => {
  const src = kind === 'v' ? `${esc(from.replace(/e$/, ''))}(?:e|es|ed|ing|s)?` : esc(from).replace(/ /g, '\\s+');
  plainMap.set(from, to);
  return src;
}).sort((a, b) => b.length - a.length).join('|')})\\b`, 'gi');
function plainLookup(found) {
  const f = found.toLowerCase().replace(/\s+/g, ' ');
  if (plainMap.has(f)) return [f, plainMap.get(f)];
  for (const [from, to, kind] of PLAIN_WORDS) {
    if (kind === 'v' && f.startsWith(from.replace(/e$/, ''))) return [from, to];
  }
  return [f, ''];
}

const NOMINAL_RE = NOMINALS.map(([noun, verb, light]) => ({
  noun,
  verb,
  re: new RegExp(`\\b(?:${light})\\s+(?:(?:an?|the|some|any|further|its|their|our|your|my|his|her|no)\\s+)?(?:[a-z-]+\\s+)?${noun}s?\\b(?!\\s+(?:log|record|table|tree|matrix|file|doc|document|page|form|tool|report|script|step|plan|process|method|gateway|provider)s?\\b)`, 'gi'),
}));
const NOMINAL_EXTRA = [
  [/\btak(?:e|es|ing|en)\s+into\s+consideration\b|\btook\s+into\s+consideration\b/gi, 'consider'],
  [/\b(?:have|has|had|having)\s+an?\s+(?:effect|impact)\s+on\b/gi, 'affect'],
  [/\b(?:is|are|was|were)\s+in\s+agreement\b/gi, 'agree'],
  [/\b(?:is|are|was|were)\s+in\s+violation\s+of\b/gi, 'violates'],
  [/\b(?:has|have|had)\s+a\s+tendency\s+to\b/gi, 'tends to'],
];
const NOUN_CHAIN = /\b[a-z]+(?:tion|sion|ment|ance|ence|ity)\s+of\s+(?:(?:the|an?|its|their|our)\s+)?(?:[a-z-]+\s+)?[a-z]+(?:tion|sion|ment|ance|ence|ity)\s+of\b/gi;

function nominalisations(doc) {
  const out = [];
  for (const { verb, re } of NOMINAL_RE) out.push(...scan(doc, re, { extra: () => ({ suggest: verb }) }));
  for (const [re, verb] of NOMINAL_EXTRA) out.push(...scan(doc, re, { extra: () => ({ suggest: verb }) }));
  out.push(...scan(doc, NOUN_CHAIN, { extra: () => ({ suggest: 'turn one of the nouns back into a verb' }) }));
  const seen = new Set();
  return out.filter((f) => { const k = `${f.line}:${f.text}`; if (seen.has(k)) return false; seen.add(k); return true; })
    .sort((a, b) => a.line - b.line);
}

const PASSIVE = new RegExp(`\\b(?:am|is|are|was|were|be|been|being)\\s+(?:(?:not|never|also|always|often|still|only|already|then|just|now|usually|sometimes|[a-z]+ly)\\s+){0,2}((?:[a-z]{3,}ed)|${IRREGULAR_PARTICIPLES.join('|')})\\b`, 'gi');
function passives(doc) {
  const found = scan(doc, PASSIVE, {
    skip: (m, unit) => {
      const part = m[1].toLowerCase();
      if (NOT_PARTICIPLES.has(part)) return true;
      const rest = after(unit, m, 48);
      if (part === 'used' && /^\s+to\b/i.test(rest)) return true;
      return /^(?:\s+[\w'\u2019-]+){0,4}\s+by\b/i.test(rest); // an actor is named
    },
  });
  doc.stats.passives = found.length;
  return found;
}

const THERE = /^there\s+(?:is|are|was|were|has been|have been|will be|exists?|remains?)\b|^there(?:'s|'re)\b/i;
const DOUBLE_NEG = /\b(?:not|never|n't|cannot|no)\s+(?:be\s+|been\s+|a\s+|an\s+|at all\s+|entirely\s+|completely\s+)?(?:un(?:like|usual|common|reasonable|likely|happy|able|aware|clear|important|related|necessary|known|welcome|helpful|fair|safe|certain|expected|familiar|acceptable|justified)|im(?:possible|probable|plausible)|in(?:significant|frequent|considerable|consistent|accurate|correct|capable|appropriate|conceivable)|dissimilar|without)\b|\b(?:can't|cannot|couldn't|won't|wouldn't|don't|doesn't|didn't|never)\s+not\b|\b(?:don't|doesn't|didn't|can't|won't|isn't|aren't|wasn't|haven't|hasn't)\s+(?:[\w'\u2019-]+\s+){0,2}(?:no|nothing|nobody|nowhere|none|never)\b/gi;

function acronyms(doc) {
  const out = [];
  const seen = new Set();
  const re = /\b([A-Z][A-Z0-9]{1,5})(s)?\b/g;
  doc.units.forEach((unit, idx) => {
    if (unit.type === 'quote') return;
    const letters = unit.text.replace(/[^A-Za-z]/g, '');
    if (letters.length > 6 && letters === letters.toUpperCase()) return; // an all-capitals line
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(unit.text))) {
      const acr = m[1];
      if (seen.has(acr)) continue;
      if (acr.replace(/[^A-Z]/g, '').length < 2 || /^[IVXLCM]+$/.test(acr)) continue;
      if (KNOWN_ACRONYMS.has(acr) || doc.terms.allow.has(acr.toLowerCase())) { seen.add(acr); continue; }
      const prev = /([A-Za-z0-9]+)\W*$/.exec(unit.text.slice(0, m.index));
      const next = /^\W*([A-Za-z0-9]+)/.exec(unit.text.slice(m.index + m[0].length));
      const caps = (w) => w && /^[A-Z]{2,}$/.test(w[1]);
      // Part of a file name or domain (DESIGN.md, Raider.IO) is not an initialism.
      if (unit.text[m.index - 1] === '.' || /^\.[A-Za-z]/.test(unit.text.slice(m.index + m[0].length))) continue;
      if (caps(prev) || caps(next)) continue; // a run of capitals is emphasis, not an initialism
      seen.add(acr);
      const defined = doc.units.slice(0, idx + 1).some((u) => u.text.includes(`(${acr})`) || u.text.includes(`(${acr}s)`))
        || /^s?\s*\((?:[A-Za-z'-]+[\s,]*){2,8}\)/.test(unit.text.slice(m.index + acr.length))
        || /^s?,?\s+(?:stands for|is short for|short for|means|or\s+[a-z]+\s+[a-z]+)/.test(unit.text.slice(m.index + acr.length));
      if (!defined) out.push(hit(unit, m.index, acr.length, { key: acr.toLowerCase() }));
    }
  });
  return out;
}

function jargon(doc) {
  const out = [];
  for (const [term, suggest] of doc.terms.flag) {
    const re = new RegExp(`(?<![A-Za-z])${esc(straighten(term)).replace(/\s+/g, '\\s+')}(?![A-Za-z])`, 'gi');
    out.push(...scan(doc, re, { types: new Set(['paragraph', 'list', 'cell', 'heading']), extra: () => (suggest ? { suggest } : {}) }));
  }
  return out.sort((a, b) => a.line - b.line);
}

// ---------------------------------------------------------------- rhythm

function longSentences(doc) {
  return doc.sentences.filter((s) => s.counted && s.words > 30)
    .sort((a, b) => b.words - a.words)
    .map((s) => ({ line: lineAt(s.unit, s.start), text: firstWords(s.text, 12), context: `${s.words} words`, words: s.words }));
}

function monotone(doc) {
  const out = [];
  const ss = doc.sentences.filter((s) => s.counted);
  const { cv, meanWords, sdWords } = doc.stats;
  if (ss.length >= 12 && cv !== null && cv < 0.3) {
    out.push({ line: lineAt(ss[0].unit, ss[0].start), text: `sentence lengths barely vary: mean ${meanWords} words, standard deviation ${sdWords}`, context: 'whole document' });
  }
  // Five or more sentences in a row within two words of each other.
  let run = [];
  const close = () => {
    if (run.length >= 5) out.push({ line: lineAt(run[0].unit, run[0].start), text: firstWords(run[0].text, 8), context: `${run.length} sentences in a row of ${Math.min(...run.map((s) => s.words))} to ${Math.max(...run.map((s) => s.words))} words` });
    run = [];
  };
  for (const s of ss) {
    if (s.words >= 6 && (!run.length || (s.unit === run[0].unit || s.unit.type === 'paragraph') && Math.abs(s.words - run[0].words) <= 2)) run.push(s);
    else { close(); if (s.words >= 6) run.push(s); }
  }
  close();
  return out;
}

function repeatedOpeners(doc) {
  const out = [];
  const key = (s) => {
    const t = tokens(s.text.toLowerCase()).slice(0, 2).map((x) => x.word);
    if (!t.length) return '';
    return ['the', 'a', 'an'].includes(t[0]) ? t.join(' ') : t[0];
  };
  for (const unit of doc.units) {
    if (unit.type !== 'paragraph') continue;
    const ss = doc.byUnit.get(unit) || [];
    let run = [];
    const close = () => {
      if (run.length >= 3) out.push(hit(unit, run[0].start, 0, { text: `"${key(run[0])}" opens ${run.length} sentences in a row`, context: firstWords(run[0].text, 10) }));
      run = [];
    };
    for (const s of ss) {
      const k = key(s);
      if (k && run.length && key(run[0]) === k) run.push(s);
      else { close(); if (k) run.push(s); }
    }
    close();
  }
  return out;
}

function uniformParagraphs(doc) {
  const out = [];
  let run = [];
  const close = () => {
    if (run.length >= 4) out.push({ line: run[0].unit.line, text: `${run.length} paragraphs in a row of ${run[0].n} sentences and about ${Math.round(run.reduce((a, r) => a + r.words, 0) / run.length)} words each`, context: firstWords(run[0].unit.text, 10) });
    run = [];
  };
  for (const unit of doc.units) {
    if (unit.type !== 'paragraph') { if (unit.type === 'heading') continue; close(); continue; }
    const ss = doc.byUnit.get(unit) || [];
    const words = ss.reduce((a, s) => a + s.words, 0);
    const cur = { unit, n: ss.length, words };
    if (ss.length < 2) { close(); continue; }
    if (run.length) {
      const mean = run.reduce((a, r) => a + r.words, 0) / run.length;
      if (cur.n === run[0].n && Math.abs(words - mean) <= mean * 0.15) { run.push(cur); continue; }
      close();
    }
    run.push(cur);
  }
  close();
  return out;
}

// ---------------------------------------------------------------- consistency

const zStems = SPELLING.filter((p) => p[2] === 'z').map((p) => p[0].slice(0, -1));
const Z_RE = new RegExp(`^(${zStems.join('|')})(z|s)(?:e|es|ed|ing|ation|ations|er|ers)$`);
const usWords = new Map(SPELLING.filter((p) => p[2] !== 'z').map(([us, uk]) => [us, uk]));
const ukWords = new Map(SPELLING.filter((p) => p[2] !== 'z').map(([us, uk]) => [uk, us]));

function mixedSpelling(doc) {
  const us = []; const uk = []; const ize = []; const ise = [];
  for (const unit of doc.units) {
    if (!PROSE.has(unit.type) && unit.type !== 'heading') continue;
    for (const t of tokens(unit.masked)) {
      const w = t.word.toLowerCase();
      const z = Z_RE.exec(w);
      const f = () => hit(unit, t.index, t.word.length, { key: w });
      if (z) (z[2] === 'z' ? ize : ise).push(f());
      else if (usWords.has(w)) { if (!SPELLING_NEUTRAL.has(w)) us.push(f()); } else if (ukWords.has(w)) uk.push(f());
    }
  }
  const out = [];
  // -ise beside US spellings, or both -ize and -ise, or US and UK forms of other words.
  if (us.length && uk.length) {
    const minority = us.length <= uk.length ? us : uk;
    const label = minority === us ? 'US spelling in a mostly UK document' : 'UK spelling in a mostly US document';
    out.push(...minority.map((f) => ({ ...f, context: `${label}: ${f.context}` })));
  }
  if (ize.length && ise.length) {
    const minority = ize.length <= ise.length ? ize : ise;
    out.push(...minority.map((f) => ({ ...f, context: `both -ize and -ise are used: ${f.context}` })));
  } else if (ise.length && us.length && !uk.length) {
    out.push(...ise.map((f) => ({ ...f, context: `-ise beside US spellings: ${f.context}` })));
  }
  return out.sort((a, b) => a.line - b.line);
}

function capitalisation(doc) {
  const groups = new Map();
  for (const s of doc.sentences) {
    const toks = tokens(s.masked);
    for (let i = 1; i < toks.length; i++) {
      const w = toks[i].word;
      if (w.length < 3 || /['\u2019-]/.test(w)) continue;
      const prevChar = s.masked.slice(0, toks[i].index).trimEnd().slice(-1);
      if (':"\u201C(\u2014'.includes(prevChar) || prevChar === MASK) continue;
      const lower = w.toLowerCase();
      let g = groups.get(lower);
      if (!g) groups.set(lower, g = new Map());
      const neighbourCap = (i > 1 && /^[A-Z]/.test(toks[i - 1].word)) || (i + 1 < toks.length && /^[A-Z]/.test(toks[i + 1].word));
      let v = g.get(w);
      if (!v) g.set(w, v = { count: 0, inName: 0, unit: s.unit, index: s.start + toks[i].index });
      v.count++;
      if (neighbourCap) v.inName++;
    }
  }
  const out = [];
  for (const [lower, g] of groups) {
    if (g.size < 2 || doc.terms.allow.has(lower)) continue;
    const variants = [...g.entries()];
    const camel = variants.filter(([w]) => /[a-z][A-Z]/.test(w));
    const caps = variants.filter(([w]) => /^[A-Z0-9]+$/.test(w) && w.length >= 3);
    const plain = variants.filter(([w]) => !/[a-z][A-Z]/.test(w) && !/^[A-Z0-9]+$/.test(w));
    let report = null;
    if (camel.length && (plain.length || camel.length > 1)) report = variants;
    // Guard: capitals for emphasis ("MUST", licence text) are not a name. An initialism is the commonest form.
    else if (caps.length && plain.length && !STOPWORDS.has(lower) && caps[0][1].count >= 2 && caps[0][1].count > Math.max(...plain.map(([, v]) => v.count))) report = variants;
    else if (!camel.length && lower.length >= 4 && !STOPWORDS.has(lower)) {
      const cap = variants.find(([w]) => /^[A-Z][a-z]+$/.test(w));
      const low = variants.find(([w]) => w === lower);
      // Guard: a capital inside a longer name ("Reading Ease") is part of that name.
      if (cap && low && cap[1].count - cap[1].inName >= 2 && low[1].count >= 2) report = [cap, low];
    }
    if (!report) continue;
    report.sort((a, b) => b[1].count - a[1].count);
    const minor = report[report.length - 1][1];
    out.push(hit(minor.unit, minor.index, lower.length, {
      text: report.map(([w, v]) => `${w} (${v.count})`).join(' / '),
      key: lower,
    }));
  }
  return out.sort((a, b) => a.line - b.line);
}

function terms(doc) {
  const out = [];
  const text = doc.units.filter((u) => PROSE.has(u.type));
  const count = (term) => {
    const re = new RegExp(`(?<![A-Za-z-])${esc(term).replace(/ /g, '[ -]')}(?:s|es|ed|d|ing)?(?![A-Za-z-])`, 'gi');
    let n = 0; let first = null;
    for (const unit of text) {
      re.lastIndex = 0;
      let m;
      while ((m = re.exec(unit.masked))) { n++; if (!first) first = hit(unit, m.index, m[0].length); }
    }
    return { term, n, first };
  };
  for (const set of SYNONYM_SETS) {
    const used = set.map(count).filter((c) => c.n >= 2 && !doc.terms.allow.has(c.term));
    if (used.length < 2) continue;
    used.sort((a, b) => b.n - a.n);
    const minor = used[used.length - 1];
    out.push({ ...minor.first, text: used.map((c) => `${c.term} (${c.n})`).join(' / '), context: `Do these name the same thing? ${minor.first.context}` });
  }
  // The same compound written joined and hyphenated ("e-mail" and "email").
  const joined = new Map(); const hyphened = new Map();
  for (const unit of text) {
    for (const t of tokens(unit.masked)) {
      const w = t.word.toLowerCase();
      if (/^[a-z]+-[a-z]+$/.test(w)) { if (!hyphened.has(w)) hyphened.set(w, { unit, t, n: 0 }); hyphened.get(w).n++; } else if (!joined.has(w)) joined.set(w, 1); else joined.set(w, joined.get(w) + 1);
    }
  }
  for (const [w, v] of hyphened) {
    const flat = w.replace('-', '');
    if (joined.has(flat)) out.push(hit(v.unit, v.t.index, w.length, { text: `${w} (${v.n}) / ${flat} (${joined.get(flat)})`, key: flat }));
  }
  return out.sort((a, b) => a.line - b.line);
}

function numerals(doc) {
  const out = [];
  const spelled = scan(doc, /\b(?:two|three|four|five|six|seven|eight|nine)\b(?!-)/gi, { types: new Set(['paragraph', 'list']) });
  const digits = scan(doc, /(?<![\w.,:/$\u00A3\u20AC#\u2013-])[2-9]\b(?![\w.,:/%\u2013-]|\s?(?:%|percent|px|em|rem|ms|kb|mb|gb|x\b|\u00D7))/gi, { types: new Set(['paragraph', 'list']) });
  if (spelled.length >= 2 && digits.length >= 2) {
    const minor = spelled.length <= digits.length ? spelled : digits;
    out.push({ ...minor[0], text: `numbers under ten: ${spelled.length} as words, ${digits.length} as digits`, key: 'small-numbers' });
  }
  const pct = scan(doc, /\d\s?%/g);
  const percent = scan(doc, /\d\s+(?:percent|per cent)\b/gi);
  if (pct.length && percent.length) {
    const minor = pct.length <= percent.length ? pct : percent;
    out.push({ ...minor[0], text: `percentages: ${pct.length} with %, ${percent.length} with the word`, key: 'percent' });
  }
  const comma = scan(doc, /(?<![\d.,])\d{1,3},\d{3}(?![\d,])/g);
  const plain = scan(doc, /(?<![\d.,:/#-])\d{4,}(?![\d.,:/-]|\s?(?:px|ms|kb|mb|gb))/g, { skip: (m) => /^(?:1[89]|20)\d{2}$/.test(m[0]) });
  if (comma.length && plain.length) {
    out.push({ ...plain[0], text: `thousands: ${comma.length} with a comma, ${plain.length} without`, key: 'thousands' });
  }
  return out;
}

// ---------------------------------------------------------------- the table

const styleRe = new RegExp(`\\b(?:${STYLE_VOCAB.map((r) => r[0]).join('|')})\\b`, 'gi');
const styleNote = (found) => {
  for (const [src, note] of STYLE_VOCAB) if (new RegExp(`^(?:${src})$`, 'i').test(found) || new RegExp(`^(?:${src.split('(?=')[0]})`, 'i').test(found)) return note;
  return '';
};

export const RULES = [
  {
    id: 'denied-contrast', group: 'formula', name: 'Denied contrast', severity: 'fix', weight: 3,
    why: 'Setting up a claim nobody made and then knocking it down doubles the words and delays the point (Orwell: prefabricated phrases; Strunk and White rule 15: put statements in positive form).',
    fix: 'Say what the thing is. Keep the contrast only if a reader does hold the first view.',
    pattern: '"not X but Y"; "isn\'t about X, it\'s about Y"; "isn\'t just X. It\'s Y"; "It\'s not X. It\'s Y."; "less X, more Y"',
    guard: '"not only ... but also"; a "but" that starts a new clause ("is not ready, but will be"); "less than"/"more than"; anything with a number; quoted text',
    detect: deniedContrast,
  },
  {
    id: 'staged-opener', group: 'formula', name: 'Staged opener', severity: 'fix', weight: 3,
    why: 'An opener that sets a stage spends the reader\'s first seconds on nothing (Strunk and White rule 17: omit needless words; GOV.UK: front-load the content).',
    fix: 'Delete it and start with the next sentence.',
    pattern: 'sentence opens with "Here\'s the thing", "Let\'s dive in", "In today\'s ...", "In a world where", "The truth is", "Picture this"',
    guard: '"In today\'s release/meeting/update ..." refers to an actual day',
    detect: (doc) => scanStarts(doc, STAGED, { skip: (m, s) => /^in today's$/i.test(m[0]) && /^\s+(?:release|update|meeting|episode|session|standup|stand-up|issue|lesson|call|build|post|edition|newsletter)\b/i.test(s.masked.slice(m[0].length)) }),
  },
  {
    id: 'signposting', group: 'formula', name: 'Signposting', severity: 'fix', weight: 2,
    why: 'Announcing that something is worth saying is slower than saying it (Federal Plain Language Guidelines: omit unnecessary words; Williams and Bizup on metadiscourse).',
    fix: 'Delete the announcement and keep the statement.',
    pattern: '"It\'s worth noting that", "It is important to note", "It should be noted", "As mentioned earlier", "Needless to say", "In this article, we will", "That being said"',
    guard: '"It is important to" followed by a real action ("to back up the database"); a bare "Note that"; quoted text',
    detect: (doc) => scan(doc, SIGNPOST),
  },
  {
    id: 'summary-closer', group: 'formula', name: 'Summary closer', severity: 'fix', weight: 2,
    why: 'A closing phrase that announces a summary signals that the next sentence repeats what was said (Strunk and White rule 17; Federal Plain Language Guidelines: be concise).',
    fix: 'Cut the phrase. If the sentence after it only repeats, cut that too.',
    pattern: 'sentence opens with "In conclusion", "To sum up", "Ultimately,", "Overall,", "In short,", "At the end of the day,", "The bottom line is", "The takeaway:"',
    guard: '"Overall", "Ultimately" and "In short" count only with a comma ("Overall score is 80" is fine); "at the end of the day" counts only when set off by commas',
    detect: (doc) => [...scanStarts(doc, CLOSER), ...scan(doc, END_OF_DAY)].sort((a, b) => a.line - b.line),
  },
  {
    id: 'restating-closer', group: 'formula', name: 'Restating closer', severity: 'fix', weight: 2,
    why: 'A last sentence that repeats the first makes the paragraph end where it began (Strunk and White rule 17; Williams and Bizup: end on new information).',
    fix: 'End on the last new fact, or cut the final sentence.',
    pattern: 'in a paragraph of three or more sentences, the last sentence shares 60% or more of the content words of the first clause',
    guard: 'paragraphs under three sentences; an opening clause with fewer than three content words; a closing question; list items',
    detect: restatingCloser,
  },
  {
    id: 'reflexive-triad', group: 'formula', name: 'Reflexive triad', severity: 'fix', weight: 2,
    why: 'Three parallel items chosen for the beat pad the sentence with words picked for sound (Orwell: phrases tacked together; Strunk and White rule 17).',
    fix: 'Keep the items that are true and needed. Two, or one, is fine.',
    pattern: '"A, B, and C" where each item is one word and at least two are qualities (abstract nouns or adjectives, by ending: -ity, -ness, -tion, -ive, -able, -ful ...), reported only at two or more and above two per 1,000 words',
    guard: 'lists of concrete things, names, numbers or code (an inventory); multi-word items; lists of four or more; any document under the density threshold',
    detect: triads,
  },
  {
    id: 'colon-reveal', group: 'formula', name: 'Colon reveal', severity: 'fix', weight: 2,
    why: 'A short lead-in and a colon stages the next clause as a reveal; done repeatedly it reads as a template (Orwell: ready-made phrases).',
    fix: 'Write it as an ordinary sentence: "The result was ..." or just state the result.',
    pattern: 'a paragraph sentence that opens with up to four words ending in a reveal noun and a colon: "The result:", "The catch:", "Here\'s the problem:", "The best part:"',
    guard: 'list items, table cells and headings (labels belong there); a colon that introduces a list at the end of a paragraph',
    detect: (doc) => scanStarts(doc, REVEAL, { types: new Set(['paragraph']), skip: (m, s) => s.masked.slice(m[0].length).trim().split(/\s+/).length < 3, extra: (m, s) => ({ text: firstWords(s.text, 9) }) }),
  },
  {
    id: 'question-then-answer', group: 'formula', name: 'Question then answer', severity: 'fix', weight: 2,
    why: 'Asking a question only to answer it at once makes the reader wait for a point the writer already had (Strunk and White rule 17).',
    fix: 'State the answer as a sentence.',
    pattern: 'a question of 12 words or fewer followed in the same paragraph by an answer of 8 words or fewer, or one that starts "It\'s", "Because", "Simple", "The answer"',
    guard: 'questions that route the reader ("Do you use Windows? Run the installer."); headings; two questions in a row; quoted questions',
    detect: questionAnswer,
  },
  {
    id: 'em-dash-density', group: 'formula', name: 'Dash density', severity: 'fix', weight: 1,
    why: 'A dash is a strong interruption; many of them leave no sentence uninterrupted (Strunk and White on the dash: use it only when a more common mark seems inadequate).',
    fix: 'Replace most with a comma, a full stop or brackets. Keep the few that mark a real break.',
    pattern: 'em dashes, spaced en dashes and spaced double hyphens, reported only at three or more and above five per 1,000 words',
    guard: 'en dashes in number ranges; a lone dash in a table cell; any document under the threshold',
    detect: emDashes,
  },
  {
    id: 'bold-label-list', group: 'formula', name: 'Bold-label list', severity: 'fix', weight: 2,
    why: 'Prose chopped into labelled fragments hides how the points relate (GOV.UK: use lists for real lists; Williams and Bizup on cohesion).',
    fix: 'If the items are steps or parallel options, keep the list and drop the bold. If they are an argument, write the paragraph.',
    pattern: 'three or more list items or paragraphs in a row that open with "**Label:**" or "**Label** -"',
    guard: 'fewer than three in a row; labels that are code (a list of commands or options); a bold run-in heading that ends in a full stop ("**Name.** Text"), which is an old convention for named rules',
    detect: boldLabels,
  },
  {
    id: 'range-flourish', group: 'formula', name: 'Range flourish', severity: 'fix', weight: 2,
    why: '"From X to Y" used for sweep names two examples and implies a range that does not exist (Orwell: say the concrete thing).',
    fix: 'Name what is covered, or give the count.',
    pattern: '"everything from X to Y", "ranging from X to Y", or a sentence that opens "From X to Y,"',
    guard: 'real ranges: numbers, dates, times, places, positions ("from start to finish", "from 5 to 10")',
    detect: (doc) => RANGE.flatMap((re) => scan(doc, re, { skip: (m) => LITERAL_RANGE.test(m[1]) || LITERAL_RANGE.test(m[2]) })).sort((a, b) => a.line - b.line),
  },
  {
    id: 'vague-attribution', group: 'formula', name: 'Vague attribution', severity: 'fix', weight: 3,
    why: 'A claim credited to nobody cannot be checked, so a careful reader discounts it (Federal Plain Language Guidelines: be precise; Orwell on vagueness).',
    fix: 'Name the study, person or document and link it. With no source to name, drop the attribution and keep the claim as the writer\'s own, and list it in the report as unsourced. Cut the claim only when the writer agrees it says nothing.',
    pattern: '"studies show", "research suggests", "experts say", "it is widely known", "according to experts", with no source in the same or the next sentence',
    guard: 'a link, footnote, citation, year or "et al." nearby; a specific referent ("this study shows", "our data shows"); quoted text',
    detect: (doc) => scan(doc, VAGUE, {
      skip: (m, unit) => {
        if (SPECIFIC_REFERENT.test(before(unit, m, 16))) return true;
        const from = unit.masked.lastIndexOf('. ', m.index) + 1;
        let to = unit.masked.indexOf('. ', m.index + m[0].length);
        to = to < 0 ? unit.masked.length : unit.masked.indexOf('. ', to + 2);
        return SOURCE_NEAR.test(unit.text.slice(from, to < 0 ? unit.text.length : to));
      },
    }),
  },
  {
    id: 'emoji-heading', group: 'formula', name: 'Emoji in a heading', severity: 'fix', weight: 1,
    why: 'A heading is for finding the section; a picture in it adds noise and is read aloud by screen readers (GOV.UK: headings should be plain and descriptive).',
    fix: 'Remove the emoji and let the words name the section.',
    pattern: 'a heading containing an emoji or a ":shortcode:"',
    guard: 'typographic symbols such as copyright, trademark and arrows',
    detect: (doc) => headings(doc, (u) => EMOJI.test(u.raw ?? u.text), 'emoji in heading'),
  },
  {
    id: 'title-case-heading', group: 'formula', name: 'Title-case heading', severity: 'fix', weight: 1,
    why: 'Sentence case is easier to scan and does not blur names with ordinary words (GOV.UK and Federal Plain Language Guidelines: sentence-case headings).',
    fix: 'Capitalise the first word and proper names only.',
    pattern: 'a heading of four or more words in which every longer word after the first is capitalised',
    guard: 'headings of three words or fewer; headings with fewer than three checkable words; headings with a comma or colon (a list of names); initialisms and camel-case names',
    detect: (doc) => headings(doc, isTitleCase, 'title case'),
  },
  {
    id: 'long-sentence', group: 'readability', name: 'Long sentence', severity: 'fix', weight: 3,
    why: 'Past about 30 words a reader has to hold the start in mind while parsing the end (Flesch 1948; Federal Plain Language Guidelines: write short sentences; GOV.UK: 25 words).',
    fix: 'Split at the conjunction or the second idea. One idea per sentence.',
    pattern: 'a sentence of more than 30 words, longest first',
    guard: 'list fragments and headings are not sentences; code and URLs count as nothing',
    detect: longSentences,
  },
  {
    id: 'plain-words', group: 'plain', name: 'Long word, short equivalent', severity: 'fix', weight: 1.5,
    why: 'The everyday word is read faster and by more people (Orwell rule 2; Federal Plain Language Guidelines: use simple words and phrases; GOV.UK: plain English).',
    fix: 'Use the short word.',
    pattern: `a table of ${PLAIN_WORDS.length} words and phrases, each with its replacement (scripts/lib/tables.mjs)`,
    guard: 'whole words only; terms the caller allows with --terms; quoted text',
    detect: (doc) => scan(doc, plainRe, { extra: (m) => { const [key, to] = plainLookup(m[0]); return { key, suggest: to }; } }),
  },
  {
    id: 'nominalisation', group: 'plain', name: 'Nominalisation', severity: 'fix', weight: 1.5,
    why: 'An action buried in a noun needs an empty verb to carry it and hides who acted (Williams and Bizup: actions in verbs; Pinker: zombie nouns).',
    fix: 'Use the verb: "make a decision" becomes "decide".',
    pattern: 'an empty verb plus an action noun ("make a decision", "conduct an investigation", "give consideration to"), and chains such as "the implementation of the optimisation of"',
    guard: 'the noun used as a label for a thing ("make a decision log", "a payment provider")',
    detect: nominalisations,
  },
  {
    id: 'there-is-opener', group: 'plain', name: '"There is" opener', severity: 'fix', weight: 1,
    why: '"There is" postpones the real subject and usually costs a "that" as well (Strunk and White rule 14; Williams and Bizup on empty subjects).',
    fix: 'Start with the subject: "There are checks that run nightly" becomes "Checks run nightly".',
    pattern: 'a sentence that opens "There is/are/was/were/has been/will be"',
    guard: 'counts and absence, where the construction is the plain way to say it ("There are three steps", "There is no undo")',
    detect: (doc) => scanStarts(doc, THERE, { skip: (m, s) => /^\s+(?:no|not|n't|only|just|\d|one|two|three|four|five|six|seven|eight|nine|ten|a few|several)\b/i.test(s.masked.slice(m[0].length)), extra: (m, s) => ({ text: firstWords(s.text, 9) }) }),
  },
  {
    id: 'double-negative', group: 'plain', name: 'Double negative', severity: 'fix', weight: 1.5,
    why: 'Two negatives make the reader work out the positive (Orwell on the "not un-" formation; Federal Plain Language Guidelines: avoid double negatives).',
    fix: 'Say the positive: "not uncommon" becomes "common".',
    pattern: '"not un-/im-/in- ..." with a listed adjective, "not without", "can\'t not", "don\'t ... nothing"',
    guard: '"not only", "not until", "not unless" and other words that merely begin with un- or in-',
    detect: (doc) => scan(doc, DOUBLE_NEG),
  },
  {
    id: 'undefined-acronym', group: 'plain', name: 'Undefined initialism', severity: 'question', weight: 0.5,
    why: 'A reader who does not know the letters is stopped; Pinker calls this the curse of knowledge (Federal Plain Language Guidelines: minimise abbreviations).',
    fix: 'Spell it out at first use with the letters in brackets, or drop the abbreviation.',
    pattern: 'the first use of an all-capitals token of two to six characters with no expansion in brackets at or before it',
    guard: 'a built-in list of widely known initialisms; terms allowed with --terms; all-capitals lines and runs; Roman numerals; code',
    detect: acronyms,
  },
  {
    id: 'jargon', group: 'plain', name: 'Flagged term', severity: 'fix', weight: 1.5,
    why: 'Terms the caller has said its readers do not know (Federal Plain Language Guidelines: write for your audience).',
    fix: 'Replace the term or define it where it first appears.',
    pattern: 'terms listed as "flag: term -> replacement" in the --terms file',
    guard: 'whole words only; nothing is flagged without a terms file',
    detect: jargon,
  },
  {
    id: 'stacked-hedge', group: 'words', name: 'Stacked hedges', severity: 'fix', weight: 2,
    why: 'One hedge states doubt; two state nothing (Williams and Bizup on hedges; Strunk and White rule 15: avoid tame, hesitating language).',
    fix: 'Keep one hedge, or say what is known and what is not.',
    pattern: '"may potentially", "could perhaps", "seems to suggest", "might possibly", "it could be argued that"',
    guard: '"could not possibly" and "can\'t possibly", where the adverb strengthens',
    detect: (doc) => scan(doc, HEDGE),
  },
  {
    id: 'intensifier', group: 'words', name: 'Intensifiers and sincerity markers', severity: 'fix', weight: 1,
    why: 'A word that insists on emphasis or honesty implies the rest lacks it (Strunk and White: "very", "really" are leeches; Pinker on intensifiers).',
    fix: 'Delete it, or replace the phrase with a stronger specific word.',
    pattern: 'truly, really, honestly, genuinely, very, extremely, incredibly, absolutely, totally, literally, frankly, undeniably, undoubtedly, "to be honest"',
    guard: '"very" as a determiner ("the very first", "at the very end"); "absolutely positioned"; quoted text',
    detect: (doc) => scan(doc, INTENSIFIER, {
      skip: (m, unit) => {
        const w = m[0].toLowerCase();
        if (w === 'very') return VERY_DETERMINER.test(after(unit, m)) && /\b(?:the|this|that|its|their|our|your|my)\s+$/i.test(before(unit, m, 8));
        if (w === 'absolutely') return /^\s+position/i.test(after(unit, m));
        return false;
      },
      extra: (m) => ({ key: m[0].toLowerCase() }),
    }),
  },
  {
    id: 'sales-language', group: 'words', name: 'Sales language', severity: 'fix', weight: 2,
    why: 'Praise words claim a quality without showing it, and readers have learned to skip them (Orwell: meaningless words; GOV.UK: avoid promotional language).',
    fix: 'Say what it does, with a number or an example.',
    pattern: 'seamless, powerful, robust, unlock, elevate, game-changing, cutting-edge, world-class, revolutionary, supercharge, effortless, empower, transformative, "to the next level"',
    guard: '"robust to", "robust standard errors"; "unlock the door/phone/account"; "elevated" and "elevate privileges"; terms allowed with --terms',
    detect: (doc) => scan(doc, SALES, { skip: salesGuard, extra: (m) => ({ key: m[0].toLowerCase() }) }),
  },
  {
    id: 'style-vocabulary', group: 'words', name: 'Excess style vocabulary', severity: 'fix', weight: 1,
    why: 'A small set of style words became sharply more common in machine-assisted text (Kobak et al. 2025; Liang et al. 2024); each one can go with no loss of meaning.',
    fix: 'Cut the word or say the specific thing it gestures at.',
    pattern: `${STYLE_VOCAB.length} entries: delve, showcase, underscore, crucial, comprehensive, notably, "Additionally,", commendable, meticulous, intricate, pivotal, noteworthy, invaluable, versatile, innovative, and a few stock metaphors (tapestry, "testament to", "the realm of", "... landscape")`,
    guard: '"underscore" the character; "showcase" the noun; "comprehensive school/insurance"; "additionally" inside a sentence; terms allowed with --terms',
    detect: (doc) => scan(doc, styleRe, { extra: (m) => ({ key: m[0].toLowerCase(), suggest: styleNote(m[0]) }) }),
  },
  {
    id: 'monotone-rhythm', group: 'rhythm', name: 'Monotone sentence length', severity: 'fix', weight: 2,
    why: 'Sentences of one length give no stress to any of them (Strunk and White rule 18; Williams and Bizup on emphasis; Flesch on variety).',
    fix: 'Let short sentences carry the main points and join the minor ones.',
    pattern: 'twelve or more sentences whose lengths have a standard deviation under 30% of the mean; or five sentences in a row within two words of each other',
    guard: 'documents under twelve sentences; sentences under six words; list fragments',
    detect: monotone,
  },
  {
    id: 'repeated-openers', group: 'rhythm', name: 'Repeated openers', severity: 'fix', weight: 1.5,
    why: 'Three sentences that start the same way read as a chant (Strunk and White rule 18: avoid a succession of loose sentences).',
    fix: 'Vary the subject, or join two of the sentences.',
    pattern: 'three or more sentences in a row in one paragraph that open with the same word (the same two words after "the", "a" or "an")',
    guard: 'list items, where parallel openings are correct; different paragraphs',
    detect: repeatedOpeners,
  },
  {
    id: 'uniform-paragraphs', group: 'rhythm', name: 'Same-shaped paragraphs', severity: 'fix', weight: 1.5,
    why: 'Paragraphs of identical size suggest the content was poured into a mould (Strunk and White rule 13: the paragraph is the unit of composition).',
    fix: 'Give each point the space it needs. Merge thin paragraphs and split crowded ones.',
    pattern: 'four or more paragraphs in a row with the same number of sentences and word counts within 15% of each other',
    guard: 'one-sentence paragraphs; lists and tables',
    detect: uniformParagraphs,
  },
  {
    id: 'inconsistent-terms', group: 'consistency', name: 'One thing, several names', severity: 'question', weight: 0.5,
    why: 'A reader assumes a new word means a new thing (Federal Plain Language Guidelines: use the same term consistently; Williams and Bizup on consistent topics).',
    fix: 'If they are the same thing, pick one name and use it throughout.',
    pattern: 'two or more words from a set of common near-synonyms ("folder"/"directory", "sign in"/"log in"), each used at least twice; or a compound written both joined and hyphenated',
    guard: 'a word used once; terms allowed with --terms. Reported as a question: the words may name different things',
    detect: terms,
  },
  {
    id: 'mixed-spelling', group: 'consistency', name: 'Mixed US and UK spelling', severity: 'question', weight: 0.5,
    why: 'Two spelling systems in one document look unedited (GOV.UK and Federal Plain Language Guidelines both ask for one consistent style).',
    fix: 'Pick one variety and change the minority spellings.',
    pattern: 'US and UK forms of listed words in one document ("color" and "colour"); both -ize and -ise; -ise beside US spellings',
    guard: '-ize beside UK spellings (Oxford spelling); words correct in both varieties ("program", "while"); code and quoted text',
    detect: mixedSpelling,
  },
  {
    id: 'inconsistent-capitalisation', group: 'consistency', name: 'Inconsistent capitalisation', severity: 'question', weight: 0.5,
    why: 'A name written two ways makes the reader wonder whether there are two things (GOV.UK style: capitalise proper names only, and consistently).',
    fix: 'Decide whether it is a name, then write it one way.',
    pattern: 'one word written with different capitals in mid-sentence: "GitHub"/"Github", "JSON"/"Json", or "Studio"/"studio" each at least twice',
    guard: 'sentence starts; words after a colon or quote mark; a capital inside a longer name; emphasis in capitals ("MUST"); terms allowed with --terms',
    detect: capitalisation,
  },
  {
    id: 'numeral-style', group: 'consistency', name: 'Mixed number style', severity: 'question', weight: 0.5,
    why: 'Switching between "3" and "three" or "%" and "percent" is a small sign that nobody read the whole text (GOV.UK and Federal Plain Language Guidelines: one number style).',
    fix: 'Pick one style for small numbers, percentages and thousands.',
    pattern: 'numbers under ten as both words and digits (two or more of each); "%" and "percent"; "1,000" and "1000"',
    guard: 'digits with units, in versions, times, ranges and money; years; "one"',
    detect: numerals,
  },
  {
    id: 'passive-voice', group: 'notes', name: 'Passive with no actor', severity: 'info', weight: 0,
    why: 'A passive with no "by" leaves out who acted, which matters when the reader needs to know (Williams and Bizup: characters as subjects; Federal Plain Language Guidelines: use active voice). It is often the right choice.',
    fix: 'Where the actor matters, name it and make it the subject. Leave the rest.',
    pattern: 'a form of "be" plus a past participle (regular "-ed" or one of a list of irregulars) with no "by" in the next five words',
    guard: 'adjectives that look like participles ("is based on", "are interested"); "used to"; an actor named with "by". Never counted as a finding or in the score',
    detect: passives,
  },
];

export const RULE_IDS = RULES.map((r) => r.id);
export const ruleById = new Map(RULES.map((r) => [r.id, r]));
