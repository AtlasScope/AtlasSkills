// Word tables for the prose instrument. Every table here was written for this
// skill from the sources named beside it. Keep them short: a long blacklist
// flags honest writing and teaches nothing.

// Long word or phrase -> short everyday equivalent.
// Basis: US Federal Plain Language Guidelines ("use simple words and phrases",
// "omit unnecessary words"), GOV.UK content design guidance ("plain English"),
// Strunk and White rule 17 ("omit needless words"), Orwell rule 2.
// A `v` entry matches verb endings (-s, -d, -ed, -ing) as well.
export const PLAIN_WORDS = [
  ['utilize', 'use', 'v'], ['utilise', 'use', 'v'], ['utilization', 'use'], ['utilisation', 'use'],
  ['leverage', 'use', 'v'], ['facilitate', 'help, make easier', 'v'], ['commence', 'start', 'v'],
  ['endeavor', 'try', 'v'], ['endeavour', 'try', 'v'], ['ascertain', 'find out', 'v'],
  ['expedite', 'speed up', 'v'], ['initiate', 'start', 'v'], ['demonstrate', 'show', 'v'],
  ['obtain', 'get', 'v'], ['assist', 'help', 'v'], ['assistance', 'help'], ['cease', 'stop', 'v'],
  ['sufficient', 'enough'], ['numerous', 'many'], ['approximately', 'about'], ['subsequently', 'later, then'],
  ['additional', 'more, extra'], ['methodology', 'method'], ['functionality', 'feature, what it does'],
  ['aforementioned', 'name the thing again'], ['in order to', 'to'], ['prior to', 'before'],
  ['subsequent to', 'after'], ['in the event that', 'if'], ['in the event of', 'if'],
  ['due to the fact that', 'because'], ['despite the fact that', 'although'], ['at this point in time', 'now'],
  ['at the present time', 'now'], ['in the near future', 'soon'], ['with regard to', 'about'],
  ['with respect to', 'about'], ['in relation to', 'about'], ['pertaining to', 'about'],
  ['for the purpose of', 'to, for'], ['in accordance with', 'under, following'], ['pursuant to', 'under'],
  ['in lieu of', 'instead of'], ['in excess of', 'more than'], ['in close proximity to', 'near'],
  ['in conjunction with', 'with'], ['by means of', 'by, with'], ['with the exception of', 'except'],
  ['until such time as', 'until'], ['whether or not', 'whether'], ['on a regular basis', 'regularly'],
  ['on a daily basis', 'daily'], ['at all times', 'always'], ['a large number of', 'many'],
  ['a number of', 'some, several'], ['the majority of', 'most'], ['a variety of', 'many, different'],
  ['each and every', 'each'], ['is able to', 'can'], ['are able to', 'can'], ['has the ability to', 'can'],
  ['it is necessary to', 'you must, we must'], ['make use of', 'use'], ['is dependent on', 'depends on'],
  ['in the process of', 'cut it: "is doing"'], ['in terms of', 'say the relation: in, for, about'],
];

// Light verb + noun where a single verb would do (Williams and Bizup, lesson 3:
// put actions in verbs; Pinker's "zombie nouns"). noun -> [verb, light verbs that trigger it].
const DO = 'conduct|conducts|conducted|conducting|perform|performs|performed|performing|carry out|carries out|carried out|carrying out|undertake|undertakes|undertook|undertaking|do|does|did|doing';
const MAKE = 'make|makes|made|making';
const GIVE = 'give|gives|gave|giving|provide|provides|provided|providing|offer|offers|offered|offering';
const REACH = 'reach|reaches|reached|reaching|come to|comes to|came to|arrive at|arrives at|arrived at';
export const NOMINALS = [
  ['decision', 'decide', `${MAKE}|${REACH}`], ['assessment', 'assess', `${MAKE}|${DO}`],
  ['determination', 'determine', MAKE], ['recommendation', 'recommend', MAKE],
  ['contribution', 'contribute', MAKE], ['assumption', 'assume', MAKE], ['observation', 'observe', MAKE],
  ['comparison', 'compare', `${MAKE}|${DO}`], ['calculation', 'calculate', `${MAKE}|${DO}`],
  ['distinction', 'distinguish', MAKE], ['improvement', 'improve', MAKE], ['adjustment', 'adjust', MAKE],
  ['arrangement', 'arrange', MAKE], ['announcement', 'announce', MAKE], ['payment', 'pay', MAKE],
  ['judgment', 'judge', MAKE], ['judgement', 'judge', MAKE], ['reference', 'refer', MAKE],
  ['selection', 'select, choose', MAKE], ['modification', 'change', MAKE], ['suggestion', 'suggest', MAKE],
  ['estimate', 'estimate', MAKE], ['attempt', 'try', MAKE], ['choice', 'choose', MAKE],
  ['evaluation', 'evaluate', `${MAKE}|${DO}`], ['investigation', 'investigate', DO],
  ['analysis', 'analyse', DO], ['examination', 'examine', DO], ['review', 'review', 'conduct|conducts|conducted|conducting|carry out|carries out|carried out|carrying out|undertake|undertakes|undertook|undertaking'],
  ['inspection', 'inspect', DO], ['measurement', 'measure', `${DO}|take|takes|took|taking`],
  ['verification', 'verify', DO], ['validation', 'validate', DO], ['installation', 'install', DO],
  ['implementation', 'implement', DO], ['audit', 'audit', 'conduct|conducts|conducted|conducting|carry out|carries out|carried out|carrying out'],
  ['consideration', 'consider', GIVE], ['explanation', 'explain', GIVE], ['description', 'describe', GIVE],
  ['indication', 'indicate, show', GIVE], ['approval', 'approve', GIVE],
  ['authorization', 'authorize', GIVE], ['authorisation', 'authorise', GIVE],
  ['notification', 'notify, tell', GIVE], ['confirmation', 'confirm', GIVE],
  ['conclusion', 'conclude', REACH], ['agreement', 'agree', REACH],
  ['discussion', 'discuss', 'have|has|had|having|hold|holds|held|holding'],
  ['tendency', 'tend', 'have|has|had|having'], ['action', 'act', 'take|takes|took|taking'],
];

// Excess style vocabulary.
// Kobak et al. (Science Advances, 2025) compared word frequencies in biomedical
// abstracts before and after 2023 and found a sudden excess of style words, mostly
// verbs and adjectives, where earlier vocabulary shifts were content nouns. Words
// they name: delves, underscores, showcasing (largest frequency ratios); potential,
// findings, crucial (largest gaps); and a common set: across, additionally,
// comprehensive, crucial, enhancing, exhibited, insights, notably, particularly, within.
// Liang et al. (ICML 2024) found the same in peer reviews; their leading adjectives
// are commendable, innovative, meticulous, intricate, notable, versatile, noteworthy,
// invaluable, pivotal, and their leading adverb is meticulously.
//
// This list keeps only the reported words that carry no information when used once
// (a reader loses nothing if the word goes). "potential", "findings", "across",
// "within", "particularly" and "insights" are left out: they are excess only in
// aggregate and ordinary in a single document. The last group is ours, by the same
// test: stock metaphors that stand in for naming the specific thing.
// [regex source, note, origin]
export const STYLE_VOCAB = [
  ['delv(?:e|es|ed|ing)', 'say what was looked at', 'Kobak'],
  ['showcas(?:es|ed|ing)|showcase(?=\\s+(?:the|a|an|how|its|their|our|your)\\b)', 'show', 'Kobak'],
  ['underscor(?:es|ed|ing)(?=\\s+(?:the|that|how|why|a|an|its|their|our)\\b)', 'shows, or state the point', 'Kobak'],
  ['crucial(?:ly)?', 'say what depends on it', 'Kobak'],
  ['comprehensive(?:ly)?(?!\\s+(?:school|insurance|income|cover))', 'say what it covers', 'Kobak'],
  ['notably', 'cut, or say why it stands out', 'Kobak'],
  ['additionally(?=,)', 'also, or start the sentence with its subject', 'Kobak'],
  ['commendable', 'say what was done well', 'Liang'],
  ['meticulous(?:ly)?', 'say what was checked', 'Liang'],
  ['intricate(?:ly)?|intricac(?:y|ies)', 'say what the parts are', 'Liang'],
  ['pivotal', 'say what turns on it', 'Liang'],
  ['noteworthy', 'say why it matters', 'Liang'],
  ['invaluable', 'say what it is used for', 'Liang'],
  ['versatile', 'list what it does', 'Liang'],
  ['innovative(?:ly)?', 'say what is new', 'Liang'],
  ['tapestry', 'name the things', 'ours'],
  ['testament to', 'shows', 'ours'],
  ['(?:in|into|within) the realm of', 'in', 'ours'],
  ['multifaceted', 'name the facets', 'ours'],
  ['(?:a )?(?:myriad|plethora) of', 'many, or the number', 'ours'],
  ['(?:ever-(?:evolving|changing)|rapidly (?:evolving|changing)|fast-paced|competitive|digital|modern|today\'s|current)\\s+(?:\\w+\\s+)?landscape', 'name the market or field', 'ours'],
  ['navigat(?:e|es|ed|ing) the (?:complexit(?:y|ies)|challenges|landscape|world|nuances)', 'say what is hard and what to do', 'ours'],
];

// US spelling -> UK spelling. `z` marks the -ize/-ise class, which is judged apart
// because -ize is also correct in Oxford (UK) spelling.
export const SPELLING = [
  ['color', 'colour'], ['colors', 'colours'], ['colored', 'coloured'], ['behavior', 'behaviour'],
  ['behaviors', 'behaviours'], ['favor', 'favour'], ['favorite', 'favourite'], ['honor', 'honour'],
  ['labor', 'labour'], ['neighbor', 'neighbour'], ['flavor', 'flavour'], ['humor', 'humour'],
  ['center', 'centre'], ['centers', 'centres'], ['centered', 'centred'], ['theater', 'theatre'],
  ['fiber', 'fibre'], ['liter', 'litre'], ['defense', 'defence'], ['offense', 'offence'],
  ['catalog', 'catalogue'], ['gray', 'grey'], ['artifact', 'artefact'],
  ['artifacts', 'artefacts'], ['skeptical', 'sceptical'], ['aging', 'ageing'],
  ['traveled', 'travelled'], ['traveling', 'travelling'], ['canceled', 'cancelled'],
  ['canceling', 'cancelling'], ['modeled', 'modelled'], ['modeling', 'modelling'],
  ['labeled', 'labelled'], ['labeling', 'labelling'], ['fulfill', 'fulfil'], ['enroll', 'enrol'],
  ['mold', 'mould'], ['aluminum', 'aluminium'], ['jewelry', 'jewellery'], ['among', 'amongst'],
  ['while', 'whilst'], ['learned', 'learnt'], ['program', 'programme'],
  ...['analy', 'organi', 'reali', 'recogni', 'optimi', 'customi', 'minimi', 'maximi', 'prioriti', 'summari',
    'standardi', 'categori', 'emphasi', 'apologi', 'authori', 'initiali', 'normali', 'synchroni', 'visuali',
    'speciali', 'capitali', 'nominali', 'humani', 'finali', 'generali', 'memori', 'moderni', 'personali',
    'critici', 'characteri', 'centrali', 'locali', 'seriali', 'tokeni', 'paralleli', 'utili']
    .map((stem) => [`${stem}z`, `${stem}s`, 'z']),
];
// Words where one member of a pair is correct in both varieties, so it proves nothing.
export const SPELLING_NEUTRAL = new Set(['among', 'while', 'learned', 'program']);

// Sets of words that often name the same thing. Used only to ask a question.
export const SYNONYM_SETS = [
  ['user', 'customer', 'client', 'member'], ['sign in', 'log in', 'login', 'sign on'],
  ['sign up', 'register', 'create an account'], ['folder', 'directory'], ['repo', 'repository'],
  ['delete', 'remove', 'erase'], ['choose', 'select', 'pick'],
  ['settings', 'preferences', 'options', 'configuration'], ['dialog', 'modal', 'popup', 'pop-up'],
  ['bug', 'defect'], ['app', 'application'], ['parameter', 'argument'], ['buy', 'purchase'],
  ['e-mail', 'email'], ['web site', 'website'],
];

// Initialisms a general reader can be expected to know, plus the common computing
// ones that would otherwise flag every technical document. Supply `flag: API` in a
// terms file to have one reported anyway.
export const KNOWN_ACRONYMS = new Set(`US USA UK EU UN OK TV DVD PDF FAQ CEO CFO CTO ID AM PM UTC GMT EST PST AI IT PC DIY
NASA URL HTML WWW USB GPS ATM PIN VAT HR TODO README ISO ASCII WIFI NB PS RSVP ASAP BC AD
API CLI JSON CSS HTTP HTTPS SQL XML YAML CSV UI UX OS CPU GPU RAM SDK IDE SSH DNS IP TCP UTF ESM
KB MB GB TB PNG JPG JPEG GIF SVG MP3 MP4 ZIP SMS`.split(/\s+/));

export const STOPWORDS = new Set(`a an the and or but if then so of to in on at by for with from as is are was were be been being
it its this that these those there here he she they we you i me my our your their his her them us not no do does did have has had
will would can could should may might must shall than too very just also only more most some any all each every both either neither
which who whom whose what when where why how about into over under after before between through during up down out off again once`.split(/\s+/));

export const IRREGULAR_PARTICIPLES = `made given taken seen known shown written built sent found kept held left told run read put set
cut lost paid sold bought brought thought taught caught chosen broken spoken stolen driven drawn grown thrown hidden forgotten eaten
beaten bitten torn worn sworn begun sung shut hit hurt split spread led fed met heard said laid meant felt dealt lent spent bent won
hung stuck struck shot sought fought understood withdrawn overridden rewritten rebuilt reset undone frozen woven proven shaken
mistaken forbidden forgiven overwritten`.split(/\s+/);

// "-ed" words that are not passive participles after a be-verb, or usually read as adjectives.
export const NOT_PARTICIPLES = new Set(`need indeed speed hundred embed feed seed proceed succeed exceed bleed breed shed wed bed red
sacred naked wicked interested concerned supposed based located related involved tired excited worried pleased experienced
advanced complicated detailed dedicated`.split(/\s+/));
