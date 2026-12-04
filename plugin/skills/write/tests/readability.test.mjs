import test from 'node:test';
import assert from 'node:assert/strict';
import {
  countWords, fleschKincaidGrade, fleschReadingEase, percentile, splitSentences, syllables,
} from '../scripts/prose.mjs';

// Word, expected syllables. Chosen to be awkward: silent e, -ed and -es endings, vowel pairs that
// split (ra-di-o) and pairs that do not (na-tion), compounds, contractions, initialisms.
const TRICKY = `the 1 table 2 tables 2 people 2 makes 1 whole 1 rules 1
wanted 2 called 1 used 1 created 3 handled 2 enabled 3 hundred 2 crawled 1 played 1 agreed 2 studied 2 tried 1
boxes 2 watches 2 pages 2 sentences 3 examples 3 clothes 1 sizes 2 languages 3 values 2
special 2 initial 3 media 3 trial 2 material 4 marriage 2 librarian 4 immediately 5
radio 3 ratio 3 scenario 4 biology 4 curious 3 religious 3 conscious 2 nation 2 million 2 opinion 3 lion 2 question 2
medium 3 science 2 client 2 quiet 2 society 4 anxiety 4 experience 4 efficient 3 patient 2 friend 1 review 2 orient 3
actual 3 situation 4 evaluate 4 language 2 quality 3 equal 2 guarantee 3 usually 4
fluent 2 influence 3 cruel 2 sequence 2 continue 3 argue 2 league 1 unique 2 dialogue 3
ruin 2 intuition 4 build 1 fruit 1 genuine 3 ambiguity 5
video 3 geography 4 neon 2 surgeon 2 courageous 3 simultaneous 5 leopard 2
create 2 area 3 idea 3 real 1 reality 4 creature 2 reason 2 already 3 nuclear 3
going 2 being 2 playing 2 trying 2 studying 3 arguing 3 building 2 poem 2 cooperate 4 heroic 3 choice 1
reuse 2 reopen 3 reinstall 3 reunion 3 reign 1 preexisting 4 deactivate 4
beyond 2 player 2 employee 3 royal 2 anyone 3 someone 2 something 2 therefore 2 baseline 2 guidelines 2 framework 2
statement 2 management 3 requirement 3 element 3 implement 3 cement 2 increment 3 announcement 3 settlement 3
likely 2 completely 3 definitely 4 useful 2 awareness 3 freely 2 simply 2
organism 4 prism 2 rhythm 2 algorithm 4 didn't 2 isn't 2 doesn't 2 don't 1 can't 1 haven't 2 it's 1 they're 1
easier 3 tier 1 easiest 3 priest 1 museum 3 continuous 4
business 2 every 2 family 3 basically 4 chocolate 3 vegetable 4 evening 2 queue 1 eye 1 one 1 use 1 users 2 hour 1 fire 1
readability 5 syllable 3 nominalisation 6 vocabulary 5 unnecessary 5 utilize 3 approximately 5 facilitate 4
seamless 2 robust 2 meticulous 4 intricate 3 comprehensive 4 crucial 2
through 1 thorough 2 thought 1 enough 2 strength 1 squirrel 2 hierarchy 4 worked 1 asked 1 edited 3 deleted 3 noted 2
HTML 4 API 3 NASA 2 URL 3 well-known 2 state-of-the-art 4`.trim().split(/\s+/);

test('syllables: tricky word list', () => {
  const wrong = [];
  for (let i = 0; i < TRICKY.length; i += 2) {
    const got = syllables(TRICKY[i]);
    if (got !== Number(TRICKY[i + 1])) wrong.push(`${TRICKY[i]}: want ${TRICKY[i + 1]}, got ${got}`);
  }
  assert.deepEqual(wrong, []);
  assert.ok(TRICKY.length / 2 > 200, 'the list should stay large');
});

test('syllables: never zero, numbers count as one', () => {
  for (const w of ['a', 'I', 'hmm', 'psst', 'by', '2026', '50,000', 'x']) assert.ok(syllables(w) >= 1, w);
  assert.equal(syllables('2026'), 1);
});

test('splitSentences: abbreviations, initials, decimals and ellipses do not end a sentence', () => {
  const s = splitSentences('We tested e.g. the importer. Dr. Lee ran v2.5 on J. K. Smith’s laptop... it passed! Did it? Yes.');
  assert.deepEqual(s.map((x) => x.text), [
    'We tested e.g. the importer.',
    'Dr. Lee ran v2.5 on J. K. Smith’s laptop... it passed!',
    'Did it?',
    'Yes.',
  ]);
  assert.equal(s[0].start, 0);
});

test('splitSentences: closing quotes and brackets stay with the sentence', () => {
  const s = splitSentences('He said "stop." Then (after a while) he left.');
  assert.equal(s.length, 2);
  assert.equal(s[0].text, 'He said "stop."');
});

test('countWords: hyphenated compounds and numbers are one word each', () => {
  assert.equal(countWords('A well-known 50,000-word file, isn’t it?'), 7);
});

test('Flesch formulas match the published constants', () => {
  // 100 words, 5 sentences, 150 syllables.
  assert.equal(Math.round(fleschReadingEase(100, 5, 150) * 100) / 100, 59.64);
  assert.equal(Math.round(fleschKincaidGrade(100, 5, 150) * 100) / 100, 9.91);
  assert.equal(fleschReadingEase(0, 0, 0), null);
});

test('percentile: nearest rank', () => {
  const xs = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  assert.equal(percentile(xs, 90), 9);
  assert.equal(percentile(xs, 50), 5);
  assert.equal(percentile([], 90), 0);
});
