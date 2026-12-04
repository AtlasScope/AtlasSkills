# The rules

Every rule `scripts/prose.mjs` applies, in the order the report groups them. The table the script runs from is
`scripts/lib/rules.mjs`; `node scripts/prose.mjs --list-rules` prints it, and a test fails if this file and the
table name different rules. Word lists are in `scripts/lib/tables.mjs`.

Each entry says what is matched, what is deliberately left alone, why the pattern weakens writing, and the fix.
The examples are in blockquotes so the instrument does not score them.

A finding is a question about a sentence. The writer may have a reason. Three kinds exist: a **fix** counts
towards the score and the exit code, a **question** counts towards the exit code only, and a **note** counts
towards neither.

## Formula patterns

Stock shapes a reader recognises before reading the words. One is harmless. Several in a page read as a template,
and the reader starts skimming.

### `denied-contrast`

Matches "not X but Y", "isn't about X, it's about Y", "isn't just X. It's Y", "It's not X. It's Y." and "less X,
more Y". Leaves alone "not only ... but also", a "but" that starts a new clause ("is not ready, but will be"),
"less than" and "more than", anything with a number, and quoted text. Why: it sets up a claim nobody made and then
knocks it down, which doubles the words and delays the point (Orwell on prefabricated phrases; Strunk and White,
"put statements in positive form"). Fix: say what the thing is. Keep the contrast only when a reader does hold
the first view.

> Before: Onboarding is not a checklist, but a relationship.
> After: Onboarding works when a new hire has one person to ask.

### `staged-opener`

Matches a sentence that opens with "Here's the thing", "Let's dive in", "In today's ...", "In a world where",
"The truth is" or "Picture this". Leaves alone "In today's release" and similar, where a real day is meant. Why:
the reader's first seconds go on nothing (Strunk and White, "omit needless words"; GOV.UK, front-load the
content). Fix: delete it and start with the next sentence.

> Before: In today's fast-moving market, pricing matters. Our plans start at $12.
> After: Our plans start at $12.

### `signposting`

Matches "It's worth noting that", "It is important to note", "It should be noted", "As mentioned earlier",
"Needless to say", "In this article, we will" and "That being said". Leaves alone "It is important to" followed
by a real action, and a bare "Note that". Why: announcing a statement is slower than making it (Federal Plain
Language Guidelines, "omit unnecessary words"; Williams and Bizup on metadiscourse). Fix: delete the announcement.

> Before: It is worth noting that the export excludes archived projects.
> After: The export excludes archived projects.

### `summary-closer`

Matches a sentence that opens with "In conclusion", "To sum up", "Ultimately,", "Overall,", "In short,", "At the
end of the day," or "The bottom line is". Leaves alone "Overall", "Ultimately" and "In short" without a comma, and
"at the end of the day" as a time. Why: the phrase signals that the next sentence repeats what was said (Strunk
and White; Federal Plain Language Guidelines, "be concise"). Fix: cut the phrase, and the sentence too if it only
repeats.

> Before: In conclusion, caching cut the page load from 3.1 to 0.9 seconds.
> After: Caching cut the page load from 3.1 to 0.9 seconds.

### `restating-closer`

Matches a paragraph of three or more sentences whose last sentence shares 60% or more of the content words of its
opening clause. Leaves alone short paragraphs, closing questions and list items. Why: the paragraph ends where it
began (Williams and Bizup, end on new information). Fix: end on the last new fact.

> Before: Small batches lower risk. Each touches one service. Rollback takes a minute. Small batches lower risk.
> After: Small batches lower risk. Each touches one service, and rollback takes a minute.

### `reflexive-triad`

Matches "A, B, and C" where each item is one word and at least two are qualities (abstract nouns or adjectives,
judged by ending), and only when there are two or more such lists and more than two per 1,000 words. Leaves alone
lists of concrete things, names, numbers and code, multi-word items and lists of four or more. Why: three
qualities in a row are usually chosen for the beat (Orwell on phrases tacked together). Fix: keep the items that
are true and needed.

> Before: The new editor is fast, flexible, and intuitive.
> After: The new editor opens a 10,000-line file in under a second.

### `colon-reveal`

Matches a paragraph sentence that opens with up to four words ending in a reveal noun and a colon: "The result:",
"The catch:", "The best part:". Leaves alone list items, table cells and headings, where a label belongs, and a
colon that introduces a list. Why: it stages the next clause as a surprise, and repeated it reads as a template
(Orwell on ready-made phrases). Fix: write an ordinary sentence.

> Before: The result: support tickets fell by a third.
> After: Support tickets fell by a third.

### `question-then-answer`

Matches a question of 12 words or fewer followed in the same paragraph by an answer of 8 words or fewer, or one
starting "It's", "Because", "Simple" or "The answer". Leaves alone questions that route the reader ("Do you use
Windows? Run the installer."), headings and quoted questions. Why: the reader waits for a point the writer already
had (Strunk and White). Fix: state the answer.

> Before: Why did the build fail? Because the cache was stale.
> After: The build failed because the cache was stale.

### `em-dash-density`

Counts em dashes, spaced en dashes and spaced double hyphens, and reports them only at three or more and above
five per 1,000 words. Leaves alone en dashes in number ranges and a lone dash in a table cell. Why: a dash is a
strong interruption, and many leave no sentence whole (Strunk and White on the dash). Fix: use a comma, a full
stop or brackets for most.

> Before: The importer — rewritten last year — handles CSV — and now JSON — without a schema.
> After: The importer, rewritten last year, handles CSV and now JSON without a schema.

### `bold-label-list`

Matches three or more list items or paragraphs in a row that open with a bold label and a colon or dash. Leaves
alone runs of fewer than three, labels that are code, and a bold run-in heading ending in a full stop. Why: prose
chopped into labelled fragments hides how the points relate (GOV.UK on lists; Williams and Bizup on cohesion).
Fix: keep the list and drop the bold if the items are parallel; write a paragraph if they are an argument.

> Before: three bullets opening "Speed:", "Safety:" and "Cost:" in bold, each with half a sentence.
> After: The migration is quick and deletes nothing. It costs one hour of downtime.

### `range-flourish`

Matches "everything from X to Y", "ranging from X to Y" and a sentence opening "From X to Y,". Leaves alone real
ranges of numbers, dates, times, places and positions. Why: it names two examples and implies a range that does
not exist (Orwell, prefer the concrete). Fix: name what is covered or give the count.

> Before: We support everything from spreadsheets to data warehouses.
> After: We support Excel, Google Sheets, Postgres and BigQuery.

### `vague-attribution`

Matches "studies show", "research suggests", "experts say", "it is widely known" and "according to experts" with
no link, citation, year or footnote in the same or the next sentence. Leaves alone a specific referent ("this
study shows", "our data shows"). Why: a claim credited to nobody cannot be checked (Federal Plain Language
Guidelines, be precise; Orwell on vagueness). Fix: name the source and link it. With no source to name, drop the attribution, keep
the claim as the writer's own and list it in the report as unsourced. Deleting the claim changes what the text
argues, so that is the writer's call. Never supply a source the writer did not give.

> Before: Studies show that short meetings are more productive.
> After: Short meetings are more productive. (Reported as unsourced.)

### `emoji-heading`

Matches a heading containing an emoji or a ":shortcode:". Leaves alone typographic symbols. Why: a heading is for
finding the section, and screen readers read the picture aloud (GOV.UK on headings). Fix: remove it.

> Before: a heading "Getting started" followed by a rocket.
> After: Getting started

### `title-case-heading`

Matches a heading of four or more words in which every longer word after the first is capitalised. Leaves alone
short headings, lists of names, initialisms and camel-case names. Why: sentence case scans faster and keeps names
distinct (GOV.UK and Federal Plain Language Guidelines). Fix: capitalise the first word and proper names only.

> Before: How To Rotate An Expired Certificate
> After: How to rotate an expired certificate

## Hard sentences

### `long-sentence`

Matches a sentence of more than 30 words, longest first. List fragments and headings are not sentences. Why: the
reader has to hold the start while parsing the end (Flesch 1948; Federal Plain Language Guidelines; GOV.UK sets
25 words). Fix: split at the second idea.

> Before: a 41-word sentence joining what the job does, when it runs and who is told when it fails.
> After: three sentences, one for each.

The header also reports mean and 90th-percentile sentence length, Flesch Reading Ease and Flesch-Kincaid grade.
A number counts as one word of one syllable; an initialism is read letter by letter.

## Plain language

### `plain-words`

Matches a table of long words and phrases that have a short everyday equivalent ("utilize" for "use", "in order
to" for "to", "prior to" for "before"). Whole words only; quoted text and terms allowed with `--terms` are left
alone. Why: the short word is read faster and by more people (Orwell's second rule; Federal Plain Language
Guidelines, "use simple words and phrases"; GOV.UK plain English). Fix: use the short word.

> Before: Prior to deployment, utilize the staging environment in order to test.
> After: Before you deploy, test on staging.

### `nominalisation`

Matches an empty verb plus an action noun ("make a decision", "conduct an investigation", "give consideration
to") and chains such as "the implementation of the optimisation of". Leaves alone the noun used as a label ("a
decision log"). Why: the action is buried in a noun and the actor disappears (Williams and Bizup, actions in
verbs; Pinker's zombie nouns). Fix: use the verb.

> Before: The committee made a decision to conduct a review of the policy.
> After: The committee decided to review the policy.

### `there-is-opener`

Matches a sentence that opens "There is", "There are", "There was" and the like. Leaves alone counts and absence
("There are three steps", "There is no undo"). Why: it postpones the real subject (Strunk and White; Williams and
Bizup on empty subjects). Fix: start with the subject.

> Before: There are several checks that run before each release.
> After: Several checks run before each release.

### `double-negative`

Matches "not" with a listed negative adjective ("not uncommon", "not impossible"), "not without", "can't not" and
"don't ... nothing". Leaves alone "not only", "not until" and words that merely begin with un- or in-. Why: the
reader has to work out the positive (Orwell on the "not un-" formation; Federal Plain Language Guidelines). Fix:
say the positive.

> Before: It is not uncommon for the sync to fail.
> After: The sync often fails.

### `undefined-acronym`

A question. Matches the first use of an all-capitals token of two to six characters with no expansion in brackets
at or before it. Leaves alone a built-in list of widely known initialisms, terms allowed with `--terms`,
all-capitals lines, Roman numerals and file names. Why: a reader who does not know the letters stops (Pinker's
curse of knowledge; Federal Plain Language Guidelines). Fix: spell it out at first use, or drop the abbreviation.

> Before: Send the request to the DPO.
> After: Send the request to the data protection officer (DPO).

### `jargon`

Matches terms listed as `flag: term -> replacement` in the `--terms` file. Nothing is flagged without one. Why:
the caller knows which words its readers do not (Federal Plain Language Guidelines, write for your audience).
Fix: replace the term or define it where it first appears.

> Before: The endpoint is idempotent.
> After: You can safely send the same request twice.

## Filler words

### `stacked-hedge`

Matches two hedges together: "may potentially", "could perhaps", "seems to suggest". Leaves alone "could not
possibly", where the adverb strengthens. Why: one hedge states doubt and two state nothing (Williams and Bizup on
hedges; Strunk and White on hesitating language). Fix: keep one, or say what is known and what is not.

> Before: This could potentially reduce costs.
> After: This could reduce costs. We have not measured by how much.

### `intensifier`

Matches "truly, really, honestly, genuinely, very, extremely, incredibly, absolutely, totally, literally, frankly"
and "to be honest". Leaves alone "very" as a determiner ("the very first"). Why: a word that insists on emphasis
or honesty implies the rest lacks it (Strunk and White; Pinker). Fix: delete it or choose a stronger word.

> Before: We are really proud of this very fast release.
> After: This release starts in 200 milliseconds.

### `sales-language`

Matches "seamless, powerful, robust, unlock, elevate, game-changing, cutting-edge, world-class, revolutionary,
supercharge, effortless, empower" and "to the next level". Leaves alone "robust to", "unlock the door" and
"elevate privileges". Why: praise claims a quality without showing it (Orwell on meaningless words; GOV.UK on
promotional language). Fix: say what it does, with a number or an example.

> Before: A powerful, seamless way to manage invoices.
> After: Send an invoice in two clicks and see when it is paid.

### `style-vocabulary`

Matches a short list of style words. The phenomenon is excess vocabulary. Kobak et al. (2025) found that a small
set of style words, mostly verbs and adjectives, became sharply more frequent in biomedical abstracts in 2023 and
2024. Liang et al. (2024) found the same for adjectives and adverbs in peer reviews. The list keeps the reported
words that carry no information in a single use: "delve, showcase, underscore, crucial, comprehensive, notably,
Additionally, commendable, meticulous, intricate, pivotal, noteworthy, invaluable, versatile, innovative". It
adds a few stock metaphors by the same test: "tapestry", "testament to", "the realm of", "... landscape". It
leaves out reported words that are ordinary in one document, such as "potential", "findings" and "across". Why:
each can go with no loss of meaning. Fix: cut it or say the specific thing. The words say nothing about who wrote
a text; people used all of them long before.

> Before: The report delves into the intricate landscape of modern tax law.
> After: The report covers three changes to tax law since 2020.

## Rhythm

### `monotone-rhythm`

Matches twelve or more sentences whose lengths have a standard deviation under 30% of the mean, or five in a row
within two words of each other. Why: no sentence carries more stress than another (Strunk and White; Williams and
Bizup on emphasis; Flesch on variety). Fix: let short sentences carry the main points.

> Before: five 14-word sentences in a row.
> After: one short sentence with the point, then two longer ones with the detail.

### `repeated-openers`

Matches three or more sentences in a row in one paragraph that open with the same word. Leaves alone list items,
where parallel openings are correct. Why: it reads as a chant (Strunk and White on a succession of loose
sentences). Fix: vary the subject or join two sentences.

> Before: We built it. We tested it. We shipped it.
> After: We built and tested it in March and shipped it in April.

### `uniform-paragraphs`

Matches four or more paragraphs in a row with the same number of sentences and word counts within 15%. Leaves
alone one-sentence paragraphs and lists. Why: identical blocks suggest content poured into a mould (Strunk and
White, the paragraph as the unit of composition). Fix: give each point the space it needs.

> Before: four paragraphs of exactly three sentences each.
> After: one long paragraph for the main case and two short ones for the exceptions.

## Questions about consistency

### `inconsistent-terms`

A question. Matches two or more words from a set of common near-synonyms ("folder" and "directory", "sign in" and
"log in"), each used at least twice, and a compound written both joined and hyphenated. Why: a reader assumes a
new word means a new thing (Federal Plain Language Guidelines; Williams and Bizup on consistent topics). Fix: if
they are the same thing, pick one name.

> Before: Open the folder. Each directory holds one project.
> After: Open the folder. Each folder holds one project.

### `mixed-spelling`

A question. Matches US and UK forms of listed words in one document, both -ize and -ise, and -ise beside US
spellings. Leaves alone -ize beside UK spellings, which is Oxford spelling, and words correct in both. Why: two
systems in one document look unedited (GOV.UK and Federal Plain Language Guidelines both ask for one style). Fix:
pick one variety.

> Before: The color picker remembers your favourite colours.
> After: The colour picker remembers your favourite colours.

### `inconsistent-capitalisation`

A question. Matches one word written with different capitals in mid-sentence: "GitHub" and "Github", or "Studio"
and "studio" at least twice each. Leaves alone sentence starts, words after a colon, capitals inside a longer name
and capitals for emphasis. Why: the reader wonders whether there are two things (GOV.UK style on capitals). Fix:
decide whether it is a name and write it one way.

> Before: Push to GitHub, then open the Github page.
> After: Push to GitHub, then open the GitHub page.

### `numeral-style`

A question. Matches numbers under ten written both as words and as digits, "%" beside "percent", and "1,000"
beside "1000". Leaves alone digits with units, versions, times, money and years. Why: it is a small sign that
nobody read the whole text (GOV.UK and Federal Plain Language Guidelines on numbers). Fix: pick one style.

> Before: It took 3 people five days.
> After: It took 3 people 5 days.

## Notes

### `passive-voice`

A note, never an error, and never part of the score. Matches a form of "be" plus a past participle with no "by"
in the next five words. Leaves alone adjectives that look like participles ("is based on") and passives with a
named actor. Why: a passive with no actor leaves out who acted, which matters when the reader needs to know
(Williams and Bizup, characters as subjects; Federal Plain Language Guidelines, use active voice). It is often the
right choice. Fix: where the actor matters, name it and make it the subject.

> Before: The account was suspended.
> After: We suspended the account. Or leave it, if who did it does not matter.

## The score

100 minus four penalties. Each is a count of findings per 1,000 words, multiplied and capped, and a text under
500 words is counted as 500 so that one finding cannot sink a short note.

| Part | Points | Cap |
| --- | --- | --- |
| Formula patterns | 5 per finding per 1,000 words | 50 |
| Filler words | 2.5 per finding per 1,000 words | 25 |
| Plain language | 1.5 per finding per 1,000 words | 15 |
| Length and rhythm | 40 times the share of sentences over 30 words, plus 1 per rhythm finding per 1,000 words | 10 |

Questions and notes are not scored. The report prints each part. The score measures formula and density. It does
not measure truth, the quality of the ideas, or who or what wrote the text, and it must never be used to claim a
text was or was not written by a person.
