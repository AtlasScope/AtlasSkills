# Editing: the method

Read this before `tighten`, and before any edit. The rules in `rules.md` find patterns. This file is the order
of work that makes an edit good, which the rules cannot supply.

## Before changing anything

1. **Save the original.** Copy it untouched: `<primary checkout>/.artifacts/write/<name>.before.md` in a
   repository, a temporary folder otherwise. `compare` needs it, and so does the writer if they dislike the edit.
2. **Read for the point.** Write one sentence: what does this piece tell its reader, and what should the reader
   do or know afterwards? If the draft has no point you can state, stop and ask. No edit fixes that.
3. **Name the reader.** Who is this for and what do they already know? If the text says, use that. If not,
   assume the reader the writer seems to assume, and say which you assumed.
4. **Run the instrument** and save the result: `prose.mjs draft.md --json > before.json`. Read the findings as
   questions about sentences, not as a list of repairs.

## The edit, in three passes

A good edit needs two things that pull against each other when done at once: phrasing a person would use, and
no change in what is claimed. So they are done apart. Pass 1 records every claim. Pass 2 rewrites for the
reader, with the claims in mind and the original's syntax out of sight. Pass 3 audits the rewrite against
pass 1 and runs the instrument.

`compare.mjs --tighten` separates what must hold from what is worth a look:

- **Facts** must hold. Every number, name, link, code span and quotation is still there.
- **Shape** must hold. The same headings, the same lists with the same items, the same bold labels.
- **To look at.** Change in length, sentences over 30 words or chained on semicolons, clipped notes left in
  prose, linking phrases the edit added. Each is a place to read again. None is a target. A sentence deformed
  to quiet one of these lines is a worse sentence.

The reader judges the edit on something no script measures: whether it now reads as if a careful person wrote
it. An edit that changes a few words and leaves stiff, clipped or knotted text as it was has failed, whatever
the checks say.

### Pass 1: the ledger

Go through the original one unit at a time. A unit is a sentence, a list item, a heading or a table row. For
each, note what it asserts, in a few words: who or what, does or is what, under which condition, how firmly, as
of when. Note the reason if it gives one ("because", "so", "to"). Then mark it:

- **says something**: a fact, a claim, a reason, a rule, a step, a limit, a doubt. Most units in real documents.
- **says it again**: the same assertion as an earlier unit. Note which one.
- **says nothing**: remove the unit and the reader knows exactly as much. An opener, a closer, a signpost, a
  mood.

The ledger is private working notes. Nothing from it goes into the rewrite or the reply: no sentence that
explains a unit, no restated reason. The rewrite holds only what the original holds.

### Pass 2: the rewrite

Work a block at a time: a paragraph, a list with its lead-in, a group of items under one label. Read the block,
take in what it tells its reader, then write that the way a careful colleague would say it to someone across
the table. Do not go through the original's sentences changing words. That produces the original with a few
words changed, which is the commonest failed edit. The claims are fixed. The sentences are yours to build.

What a careful colleague does:

1. **Leaves out what says nothing.** Units marked "says nothing" go whole. A repeated point stays once. Words
   that carry nothing go: "in order to", "it should be noted that", a second hedge, a phrase that repeats the
   heading.
2. **Puts each sentence in the order it is understood.** Who or what first, then what it does, then the
   detail. The whole before its parts: a total before its breakdown, a rule before its exception. A condition
   before the result when the result makes no sense without it. When a sentence is knotted, rebuild it from
   what it means. Putting a full stop in the middle of a knot leaves two knots.
3. **Gives each idea its own sentence.** A sentence carrying three ideas becomes two or three, each starting
   on its own subject. Do not patch the join with "However", "Therefore", "Additionally", "It also" or "That
   is because". If the original stated a link ("so", "because", a colon that gave the reason), keep that link
   in ordinary words. A run of four or more parallel items that each carry a qualifier reads better as a list.
   Two or three stay in the sentence.
4. **Says notes as sentences.** A fragment, a label-and-colon line or a slash pair in running prose becomes
   the sentence a person would say. So does a list item that explains behaviour, a risk or a result. It may
   take a few more words, and that is the right price. A slash that gives one thing two names stays. A
   reference item, a name and what it is, stays compact.
5. **Uses the words people say.** A phrase nobody would say aloud gets the plain one that means the same. An
   action hidden in a noun gets its verb back. An "it" or "this" that could point two ways is named. No
   inversion for effect ("Gone are the..."), no flourish. Where the document is working notes, a change
   description or a guide, write the contractions a person would say. In a spec, a policy or anything formal,
   do not add them.
6. **Does not lean on one crutch.** If the notes repeat a status word in every line, a person would vary it
   with words that mean the same, and would not then repeat the replacement. Read down the left edge: sentences
   that all open the same way need a different build, not a different first word.
7. **Keeps what the reader scans by.** Headings, lists, tables, code, links, numbering and bold labels stay,
   in order. When a bold label is followed by a dash and a fragment, the label can become the subject of a
   real sentence: it stays bold, stays first, and the dash goes. A short "**Label:** value" entry stays as it
   is. Never drop a label's bold, fold it into the middle of a sentence or turn it into a heading.
8. **Keeps the writer.** Their terms, their names for things, their person. No "I", "we" or "you" the original
   did not use. A description stays a description and an order stays an order. A sentence stays untouched only
   if it is the sentence you would have written.

A blockquote the writer uses as a note or callout ("> Amended 3 May: ...", "> Note: ...") is their own prose
and is edited like the rest. Only words in quotation marks, or attributed to someone else, are a quotation.

For pasted text, the reply always ends with the whole rewrite, even when it was also saved to a file. Write
each paragraph and each list item on one line. Do not carry over line breaks that fall in the middle of a
sentence.

### Pass 3: the check

First the ledger. For every unit marked "says something", find where it is now and confirm five things. When
one fails, repair that one thing, usually by putting back the writer's exact word, and keep the sentence you
built around it. Do not hand the whole sentence back to the original.

1. **Present.** The assertion is there, with its reason if it had one.
2. **Same scope.** Each qualifier still attaches to the word it attached to. "Independently audited, encrypted
   backups" says who audited them; "encrypted backups you can audit independently" moved "independently" onto
   the reader. A shortened phrase still says the whole thing: "is never used as X" is not "never X".
3. **Same strength.** "Is still open" is not "is unfinished". "Was ruled out" is not "looked unlikely".
   "Addresses" is not "fixes". "Approves" is not "can approve". "Instead of X" is not "replacing X", which
   says X existed. The writer's exact verb for a finding, a status or a decision is a term: keep it.
4. **Same time, actor and mood.** A date fixed to the document stays fixed: "a year earlier" does not become
   "a year ago". Present tense stays present. "Two tests were rewritten" says this change did it; "two tests
   now cover" does not. A description has not become an order, nor an order a description.
5. **Nothing new.** No "so", "because" or "which means" the writer did not write. No person the writer did
   not use. No "at least", "only" or "always" the writer did not write. No gloss on their shorthand.

Then the ear. Read the rewrite from the top as if aloud, at speaking pace. Stop wherever you would stumble or
would not say it that way: a word used twice in a sentence, the same opener three lines running, a formal
connective, a phrase squeezed to save a word, a fragment left behind by a split. Rebuild that sentence. Then
check it against the ledger again, because a rebuilt sentence is where meaning slips.

Then the instrument. Save the rewrite and run `compare.mjs original.md rewrite.md --tighten`.

- **Facts or Shape FAIL.** Fix the edit and run it again. Never report either as clear when it is not.
- **To look at.** Read each line it lists. Fix the ones where a reader would stumble: a long sentence you
  tripped on, a note left in prose, a linking phrase the original did without. Leave the ones that are right:
  a long sentence whose condition cannot be parted from its rule, a list item that grew because a note became
  a sentence. If the edit is more than a tenth longer, find what you added beyond finishing notes and cut it.

Three runs at most. Whatever still fails is named in the reply with the reason.

If the original already reads as a careful person wrote it, the edit is small and the reply says so. Padding
is not added to show work, and words are not changed to show work.

If scripts cannot be run, count the words yourself, walk the checks by hand and say the numbers are missing.

## Padding or substance: worked examples

The test for "says nothing" is removal: delete the unit and ask what the reader no longer knows. If the answer is
"nothing", cut it. If the answer is anything at all, that thing is the claim, and it stays in plain words.

| Original | What a reader would lose | Edit |
| --- | --- | --- |
| "In today's fast-moving world, backups matter more than ever." | Nothing. | Cut. |
| "It's not just a tool, it's a new way of working." | Nothing. | Cut. |
| "Good review builds clarity, consistency and confidence." | Nothing the text supports. | Cut, unless a later sentence backs one of the three; then keep that one with its support. |
| "It makes the codebase more readable, maintainable and reliable." | That review improves the code in ways a reader can check. | "It makes the code easier to read and maintain, and catches defects." Compress, do not cut. |
| "The research is clear, the benefits are real, and the cost is small." | That the cost is small. The first two are mood. | "The cost is small." |
| "Experts agree that teams which review code ship fewer defects." | The claim. The credit is empty. | "Teams that review code ship fewer defects." Report it as unsourced. |
| "We're not raising prices to grow margins; we're raising them to cover the export engine's costs." | The reason. | "We are raising prices to cover the cost of the export engine." |
| "It is important to note that speed can come at the cost of depth." | The caution. | "Speed can cost depth." |
| "Ultimately, the goal is progress, not perfection." | Possibly the writer's standard for done. | Keep as "The goal is progress" if the text acts on it; otherwise cut and list it in the report. |
| "No refunds after 30 days; no exceptions for annual plans." | Two rules. Terse is not padded. | Leave. |

A list of praise is the hard case. Ask of each item what the text does to support it. Supported items stay, said
as what the thing does. Unsupported items go. If that empties the list, the sentence goes, and the report says so.

## Dense, stiff or clipped: worked examples

Notes, specs and change descriptions often have no padding at all. What trips their reader is a sentence
carrying four ideas, a phrase from a planning meeting, a line of shorthand. The edit is to rebuild the sentence
from what it means. These show the kind of change, not wording to reuse.

| Original | Edit | What happened |
| --- | --- | --- |
| "Bookings made by a member whose card has lapsed, unless the lapse is under a week old, in which case a reminder goes out, are held until the desk clears them." | "The desk has to clear any booking from a member whose card has lapsed. If the card lapsed less than a week ago, the member gets a reminder instead." | Rebuilt from the meaning: the rule, then its exception. A full stop in the middle would not have done it. |
| "9 refunded, 3 disputed, 200 shipped of 212 orders; 40 from new customers." | "Of 212 orders, 200 shipped, 9 were refunded and 3 are disputed. 40 came from new customers." | The whole before its parts. The tenses the notes implied are kept apart. |
| "- **Summary** — totals by month, top five customers, open invoices" | "- **Summary** shows totals by month, the top five customers and open invoices." | The label is the subject. It stays bold and first, and the dash goes. |
| "- Retry: 3 attempts, then queue; admin alert if queue > 50" | "- Retries run three times, then the job goes to the queue. An admin is alerted if the queue passes 50." | A list item that explains behaviour becomes sentences. It grew by ten words, and that is fine. |
| "- `retry`: attempts before queueing" | Leave. | A name and what it is. Compact is right. |
| "The importer skips rows with no date, which previously caused the nightly total to be wrong, and it logs each one." | "The importer skips rows with no date and logs each one. Those rows used to make the nightly total wrong." | Two ideas, two sentences, each starting on its subject. No "However" or "Additionally" at the join. |
| "Utilisation of the legacy endpoint is not recommended subsequent to the March release." | "Don't use the old endpoint after the March release." in a guide; "The old endpoint should not be used after the March release." in a spec. | Plain words. The register decides the contraction and the mood stays advice, not a ban. |
| "The audit found access logs incomplete for two of nine sites." | Leave, or "The audit found incomplete access logs at two of the nine sites." | Already what a person would say. "Found" is the writer's strength: not "suggests", not "confirmed". |

What the edit must not add:

- A sentence opener that repeats the one before ("It shows... It also shows...").
- A linking phrase the original did not need: "that is because", "this means", "however", "therefore".
- A subject and verb for a reference item that was clear without them.
- A longer phrase for the writer's plain word, or a narrated result: "`lint` clean" does not become "`lint`
  was run and came back clean".
- A limit a rule did not have: "No ratings" has not become "Public pages give no ratings".

## What must survive

- **Every fact.** Numbers, dates, amounts, names, URLs, code, quotations. `compare` checks these. A fact may
  move, and a number may change form ("three" to "3"), but it may not vanish or change value.
- **Quotations word for word.** A quotation is evidence. Do not tidy it.
- **The writer's terms.** If they call it a "workspace", it is a workspace every time. Do not introduce a synonym
  for variety, and do not replace their plain word with a more formal one.
- **The writer's voice.** Keep their person (I, we, you), their contractions, their habit of short or long
  sentences, their humour if it carries meaning. Do not add an "I" or a "we" the writer did not use.
- **Every claim and reason, at its strength.** Pass 3 is how. Removing a second hedge is fine; removing the only
  one changes what is claimed.
- **Meaning in structure.** A numbered list of steps stays a numbered list. A table stays a table. A list's
  items keep one form: if they describe, none becomes an instruction. A bold question used as a label
  ("**Why now?**") is the exception: write the answer as a sentence.

## What an edit never does

- Invent a fact, a figure, a source, an example or a quotation. If a claim needs a source and has none, say so
  in the report and leave the claim marked.
- Add errors, slang, filler or invented personal detail to make text seem less polished. That makes writing
  worse on purpose.
- Trade one formula for another. Swapping dashes for semicolons, "not X but Y" for "rather than X, Y", or
  "very" for "extremely" changes the count and nothing else. If the sentence had no content, cut it.
- Write to the score. The score rises when formula falls, which is a side effect of a good edit and not its aim.
  A text can score 100 and be wrong, dull or empty.
- Fix what was right. A passive with no actor is correct when the actor is unknown or beside the point. Three
  real things make a real list. An initialism the audience uses daily needs no expansion.

## After the edit

1. `compare.mjs before.md after.md --tighten`. Lost or altered facts must be none, and Facts and Shape must be
   clear; fix the edit, not the report. If a fact was cut on purpose (a repeated figure, an aside), name it.
   Sort every sentence it lists as not carried over against the ledger.
2. Look at "New in the after". Anything listed there came from you. Remove it unless it is a reworded form of
   something the writer said.
3. Look at findings the edit added. An edit should not introduce patterns.
4. Report: what changed in two or three sentences, the before-and-after table, the facts line, the tighten
   checks, with anything it listed that you left and why, and any questions for the writer in one batch.

## How much to cut

There is no target. Report the change in length; do not aim for one. Formulaic drafts often lose a third or more because
whole sentences go. A careful writer's draft may lose a tenth. If an edit removes more than half, say what kind of
material went, so the writer can check nothing they valued was padding only to you.

## When the request is to seem human

Requests to make text "undetectable", to "pass" a detector, or to hide that a model helped where a school,
publisher or employer requires disclosure are declined in one line. The instrument cannot say who wrote a text,
and no edit can promise what a detector will do. Offer what this skill does: make the writing clearer and more
the writer's own. That is a different job with a different test.
