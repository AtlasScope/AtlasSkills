// Words, syllables, sentences and the two Flesch measures. English only.
//
// Flesch Reading Ease (Flesch 1948):  206.835 - 1.015 (words/sentences) - 84.6 (syllables/words)
// Flesch-Kincaid grade (Kincaid et al. 1975):  0.39 (words/sentences) + 11.8 (syllables/words) - 15.59

const WORD = /[A-Za-z]+(?:['\u2019-][A-Za-z]+)*|\d[\d,.]*\d|\d/g;

/** Word tokens with offsets. A number counts as one word; a hyphenated compound as one word. */
export function tokens(text) {
  const out = [];
  WORD.lastIndex = 0;
  let m;
  while ((m = WORD.exec(text))) out.push({ word: m[0], index: m.index });
  return out;
}

export function countWords(text) {
  const m = text.match(WORD);
  return m ? m.length : 0;
}

// Words the rules below get wrong, checked by hand. Mostly compounds with a silent "e" inside.
const EXCEPTIONS = new Map(Object.entries({
  something: 2, sometimes: 2, someone: 2, somewhere: 2, somewhat: 2, somehow: 2, someday: 2,
  therefore: 2, whereas: 2, elsewhere: 2, anyone: 3, anywhere: 3, everyone: 3, everything: 3,
  everywhere: 3, everybody: 4, every: 2, evening: 2, business: 2, businesses: 3,
  baseline: 2, timeline: 2, guideline: 2, guidelines: 2, pipeline: 2, lifetime: 2, sometime: 2,
  framework: 2, namespace: 2, homepage: 2, safeguard: 2, wholesale: 2, awesome: 2, nonetheless: 3,
  nevertheless: 4, furthermore: 3, moreover: 3, forever: 3, whoever: 3, whatever: 3, however: 3,
  recipe: 3, maybe: 2, cafe: 2, resume: 2, simile: 3, acne: 2, karaoke: 4,
  italian: 3, familiar: 3, brilliant: 2, william: 2, soldier: 2, righteous: 2, twentieth: 3,
  european: 4, ruin: 2, ruined: 2, fluid: 2, genuine: 3, suicide: 3, poetry: 3, being: 2,
  science: 2, sciences: 3, scientist: 3, scientific: 4, quiet: 2, diet: 2, client: 2, clients: 2,
  people: 2, queue: 1, queued: 1, eye: 1, eyes: 1, area: 3, areas: 3, idea: 3, ideas: 3,
  wednesday: 2, february: 4, beautiful: 3, beauty: 2, colleague: 2, colleagues: 2, tongue: 1,
  league: 1, vague: 1, plague: 1, unique: 2, technique: 2, antique: 2, catalogue: 3, dialogue: 3,
  argue: 2, argued: 2, argues: 2, hour: 1, hours: 1, our: 1, fire: 1, real: 1, really: 2,
  create: 2, creates: 2, created: 3, creating: 3, naked: 2, wicked: 2, beloved: 3, learned: 1,
  aged: 1, used: 1, based: 1, the: 1, a: 1, i: 1, mr: 2, mrs: 2, ms: 1, dr: 2, vs: 2, etc: 4,
  simultaneous: 5, miscellaneous: 5, spontaneous: 4, hierarchy: 4, interesting: 3, different: 3,
  reliable: 4, variable: 4, variables: 4, museum: 3, video: 3, videos: 3, radio: 3, studio: 3,
  realize: 3, realise: 3, reality: 4, realistic: 4, react: 2, reaction: 3, theory: 3, theories: 3,
  preference: 3, reference: 3, references: 4, difference: 3, differences: 4, conference: 3,
  deceased: 2, increased: 2, decreased: 2, released: 2, pleased: 1, ceased: 1, leased: 1,
  judgement: 2, acknowledgement: 4, vehicle: 3, vehicles: 3, isle: 1, aisle: 1, rhythm: 2,
  usage: 2, lineage: 3, mileage: 2, image: 2, images: 3, message: 2, messages: 3,
  via: 2, bias: 2, biases: 3, dial: 2, trial: 2, trials: 2, giant: 2, diary: 3, liar: 2,
  lion: 2, riot: 2, prior: 2, pioneer: 3, violin: 3, violent: 3, violence: 3, period: 3,
  poem: 2, poet: 2, going: 2, doing: 2, seeing: 2, zoology: 4, cooperate: 4, cooperation: 5,
  coordinate: 4, coordination: 5, coincide: 3, coexist: 3, heroic: 3, stoic: 2, naive: 2,
  mosaic: 3, archaic: 3, chaos: 2, chaotic: 3, deity: 3, spontaneity: 5, homogeneous: 5,
  nuclear: 3, linear: 3, theater: 3, theatre: 3, permeate: 3, delineate: 4, ocean: 2, oceans: 2,
  json: 2, "haven't": 2, neon: 2,
}));

const ADD = [
  /[^ctsg]ia(?!ge)/, /^ia/, // me-di-a, tri-al, but not so-cial or mar-riage
  /(?<!ll|[tscgxn])io/, /[tscgx]io(?!n|us)/, /^io/, // ra-di-o, li-on, ra-ti-o, but not na-tion or mil-lion
  /iu/, /iety/, /(?<!fr)(?<![cts])ie[nt](?!y)/, // me-di-um, so-ci-e-ty, cli-ent, o-ri-ent, but not friend or pa-tient
  /[^qg]ua(?!d)/, /[^qg]ue[lnt]/, /uit[yi]/, /uous/, // ac-tu-al, flu-ent, in-tu-i-tion, con-tin-u-ous
  /(?<!g)eo(?!us|ple|par)/, /^geo(?!rg)/, /(?<![gt])eous/, // vid-e-o, ge-og-ra-phy, hid-e-ous, but not sur-geon
  /[aeiou]ing/, /[^aeiou]ying/, // go-ing, try-ing
  /[^s]sm$/, /thm$/, // or-gan-is-m, al-go-rith-m
  /[^aeiou]ier$/, /[^aeiou]iest$/, // eas-i-er, eas-i-est (length checked below)
  /eum$/, /oic(?!e)/, /poe[mt]/,
  /^re(?:use|usab|in[sfvct]|enter|enact|iter|assur|assign|assess|assert|arrang|appear|apply|appl|activ|adjust|align|alloc|elect|emerg|evaluat|examin|edit|establish|unit|unif|union|imburs|imagin|educat)/,
  /^pre(?:exist|ambl|empt|emin|arrang|approv|occup)/,
  /^de(?:activ|alloc|escal|emphas)/,
  /^co(?:op|ord|inc|ex|auth)/,
  /crea(?!m|k|s|tu)/, /idea/, /area/, /eate/,
];

const VOWEL = 'aeiou';
const isVowelAt = (w, i) => {
  const c = w[i];
  if (VOWEL.includes(c)) return true;
  if (c !== 'y') return false;
  // "y" is a consonant at the start of a word and between two vowels (be-yond, play-er).
  if (i === 0) return false;
  const before = VOWEL.includes(w[i - 1]);
  const after = i + 1 < w.length && VOWEL.includes(w[i + 1]);
  return !(before && after);
};

function syllablesInPart(raw) {
  let w = raw.toLowerCase().replace(/\u2019/g, "'").replace(/[^a-z']/g, '');
  if (!w) return 0;
  if (EXCEPTIONS.has(w)) return EXCEPTIONS.get(w);
  if (w.endsWith("n't")) {
    // did-n't adds a syllable after a consonant; don't and can't do not.
    const stem = w.slice(0, -3);
    if (!stem) return 1;
    return syllablesInPart(stem) + (/[aeiou]$/.test(stem) ? 0 : 1);
  }
  w = w.replace(/'(?:s|d|ll|ve|re|m)$/, '').replace(/'/g, '');
  if (EXCEPTIONS.has(w)) return EXCEPTIONS.get(w);
  if (w.length > 3 && w.endsWith('s') && !w.endsWith('ss') && EXCEPTIONS.has(w.slice(0, -1))) {
    return EXCEPTIONS.get(w.slice(0, -1));
  }
  const word = w;
  const w2 = w;
  if (w2.length <= 2) return 1;

  // Vowel groups.
  const starts = [];
  let inGroup = false;
  for (let i = 0; i < w2.length; i++) {
    const v = isVowelAt(w2, i);
    if (v && !inGroup) starts.push(i);
    inGroup = v;
  }
  let count = starts.length;
  const loneE = (pos) => w2[pos] === 'e' && starts.includes(pos) && (pos + 1 >= w2.length || !isVowelAt(w2, pos + 1));

  if (count > 1) {
    const end = w2.length - 1;
    if (w2.length <= 3) {
      if (w2[end] === 'e' && loneE(end)) count--;
    } else if (w2[end] === 'e' && loneE(end)) {
      // Silent final "e", except a syllabic "-le" or "-re" after a consonant (ta-ble, cen-tre).
      if (!/[^aeiouy][lr]e$/.test(w2)) count--;
    } else if (w2.endsWith('ed') && loneE(end - 1)) {
      // "-ed" is silent unless it follows t or d, or a stop consonant plus l or r (han-dled, hun-dred).
      if (!/[td]ed$/.test(w2) && !/[bcdfgkptz][lr]ed$/.test(w2)) count--;
    } else if (w2.endsWith('es') && loneE(end - 1)) {
      // "-es" is silent unless it follows a sibilant, or a syllabic "-le" (box-es, ta-bles).
      if (!/(?:[sxzcg]|ch|sh)es$/.test(w2) && !/[^aeiouy]les$/.test(w2)) count--;
    }
  }
  // Silent "e" before a suffix: state-ment, like-ly, care-ful, aware-ness.
  if (/(?:[gvsz]|[aeiou]t|[nra]c|[iu]r)ements?$/.test(w2)) count--;
  if (/[^aeiou]e(?:ly|ful|fully|less|lessly|ness)$/.test(w2) && !/[^aeiouy]le(?:ly|ness)$/.test(w2)) count--;
  if (/(?:[qg])ue$/.test(w2) && count > 1) count--;

  for (const re of ADD) {
    if (!re.test(word)) continue;
    if ((re.source.includes('ier$') && w2.length < 6) || (re.source.includes('iest$') && w2.length < 7)) continue;
    count++;
  }
  return Math.max(1, count);
}

const cache = new Map();

/** Syllables in one word. Hyphenated parts are counted separately; an initialism is read letter by letter. */
export function syllables(word) {
  const hit = cache.get(word);
  if (hit !== undefined) return hit;
  let n;
  if (/^\d/.test(word)) n = 1;
  else if (/^[A-Z]{2,}s?$/.test(word) && !(word.length >= 4 && /[AEIOU]/.test(word))) {
    const letters = word.replace(/s$/, '');
    n = [...letters].reduce((sum, c) => sum + (c === 'W' ? 3 : 1), 0);
  } else {
    n = word.split(/[-\u2019]|(?<=[a-z])'(?=[a-z]{3,})/i).reduce((sum, part) => sum + syllablesInPart(part), 0) || 1;
  }
  if (cache.size < 50000) cache.set(word, n);
  return n;
}

const ABBREV = new Set(['e.g', 'i.e', 'etc', 'vs', 'mr', 'mrs', 'ms', 'dr', 'prof', 'st', 'no', 'fig', 'figs', 'inc', 'ltd', 'co',
  'corp', 'cf', 'al', 'ed', 'eds', 'vol', 'pp', 'approx', 'est', 'min', 'max', 'jr', 'sr', 'a.m', 'p.m', 'u.s', 'u.k', 'ca', 'viz']);

/**
 * Split text into sentences. Returns [{ start, end, text }] with offsets into `text`.
 * Guards: common abbreviations, single initials, decimals and ellipses do not end a sentence.
 */
export function splitSentences(text) {
  const out = [];
  let start = 0;
  const re = /[.!?]+(?:["'\u201D\u2019)\]]+)?(?=\s|$)/g;
  let m;
  while ((m = re.exec(text))) {
    const end = m.index + m[0].length;
    if (m[0][0] === '.' && !/[!?]/.test(m[0])) {
      const before = /([A-Za-z.]+)$/.exec(text.slice(Math.max(0, m.index - 12), m.index));
      const prev = before ? before[1].toLowerCase() : '';
      const rest = text.slice(end).trimStart();
      if (prev && (ABBREV.has(prev) || /^[a-z]$/.test(prev)) && rest) {
        if (prev !== 'etc' || /^[a-z(]/.test(rest)) continue;
      }
      if (rest && /^[a-z,;]/.test(rest)) continue; // lower case after a stop: not a boundary
    }
    const slice = text.slice(start, end);
    if (slice.trim()) out.push({ start: start + (slice.length - slice.trimStart().length), end, text: slice.trim() });
    start = end;
  }
  const tail = text.slice(start);
  if (tail.trim()) out.push({ start: start + (tail.length - tail.trimStart().length), end: text.length, text: tail.trim() });
  return out;
}

export function percentile(sorted, p) {
  if (!sorted.length) return 0;
  const rank = Math.ceil((p / 100) * sorted.length);
  return sorted[Math.min(sorted.length, Math.max(1, rank)) - 1];
}

export function fleschReadingEase(words, sentences, syl) {
  if (!words || !sentences) return null;
  return 206.835 - 1.015 * (words / sentences) - 84.6 * (syl / words);
}

export function fleschKincaidGrade(words, sentences, syl) {
  if (!words || !sentences) return null;
  return 0.39 * (words / sentences) + 11.8 * (syl / words) - 15.59;
}
