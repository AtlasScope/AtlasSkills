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

Guidance about what a good edit looks like does not make one. Two things do: working unit by unit, and
checking the result against outcomes the instrument measures. A `tighten` has four outcomes, and
`compare.mjs --tighten` reports each:

- **Facts.** Every number, name, link, code span and quotation is still there.
- **Length.** Shorter when the original had padding. When the original is clipped notes, finishing them costs
  words, and the edit may run up to a tenth longer. Past a tenth, the edit added padding and has failed.
- **Shape.** The same headings, the same lists, the same bold labels. No list item grew.
- **Density.** No sentence runs over 30 words, strings clauses on two or more semicolons, or carries a run of
  five or more items inline.
- **Filler.** The edit added no "that is because", "this means", "it also" or the like.
- **Notes.** No clipped note is left in running prose: a line with no verb, a label and a colon, a slash pair.

A reader judges the edit on one more thing no script measures: whether it now reads as if a careful person
wrote it. An edit that clears every check and leaves the text much as it was has not done the job. Clipped,
stiff or awkward sentences are the work, as much as padding is.

### Pass 1: the ledger

Go through the original one unit at a time. A unit is a sentence, a list item, a heading or a table row. For
each, note what it asserts, in a few words: who or what, does or is what, under which condition, how firmly, as
of when. Note the reason if it gives one ("because", "so", "to"). Then mark it:

- **says something**: a fact, a claim, a reason, a rule, a step, a limit, a doubt. Most units in real documents.
- **says it again**: the same assertion as an earlier unit. Note which one.
- **says nothing**: remove the unit and the reader knows exactly as much. An opener, a closer, a signpost, a
  mood.

The ledger is private working notes. Nothing from it goes into the rewrite or the reply: no sentence that
explains a unit, no "that is because", no restated reason. The rewrite holds only what the original holds.

Also run `compare.mjs original.md original.md --tighten`. With the original as both files, the Density lines
are the sentences that must be split and the rest is the shape to keep.

### Pass 2: the rewrite

Work in this order.

1. **Cut.** Units marked "says nothing" go whole. A repeated point stays once. Inside the sentences that stay,
   take out the words that carry nothing: "in order to", "it should be noted that", "currently", a second
   hedge, a phrase that repeats the heading.
2. **Split what is dense.** Every sentence over 30 words, and every chain on semicolons or middle dots, is
   broken up. Two ideas become two sentences, split at the second idea. A run of five or more parallel items,
   or of items that each carry their own qualifier, becomes a list under the words that introduced them. Two
   or three items stay in a sentence: a bullet list the original did not have makes a short passage longer and
   reads as a form. Never invent an order ("First... Next... Then come...") or write a run of sentences that
   each restart ("It is... It also..."). Every piece left by a split
   must be a full sentence or a list item: swapping semicolons for full stops and leaving fragments ("Where it
   drops, and on which difficulties.") reads worse than the original. A link the original stated ("so",
   "because", a colon that gave the reason) is still stated after the split.
3. **Finish the clipped notes.** In running prose, a fragment, a label-and-colon line or a slash pair becomes
   the sentence a person would say, with the fewest words that make it one: usually one verb, shared across
   fragments. "Public pages: plain, no jargon" becomes "Public pages are plain and use no jargon". "Unit 8 of
   8; browser 3 of 3" becomes "Unit tests pass 8 of 8 and browser tests 3 of 3". "slow/unreliable" becomes
   "slow or unreliable", but a slash that gives one thing two names ("the profile/gear button") stays. A status
   word the notes repeat in nearly every sentence ("remains") is varied the way a person would, with words
   that keep its meaning ("is still", "keeps", "stays"), and no replacement is itself repeated.
4. **Say the stiff or awkward phrase plainly.** A phrase nobody would say aloud gets the words a person would
   use, when they mean the same: "chronic defects" to "long-standing problems", "whether or not" to
   "whether", "trial consent" to "consent to the trial", "the before-save hook" to "the hook that runs before
   saving". An action hidden in a noun gets its verb back. An "it" or "this" that could point two ways is
   named. Leave a term the document defines, capitalises, puts in code or uses as a name.
5. **Leave the shape.** Headings stay headings and keep their order. A list stays a list with the same items.
   A bold label stays bold and stays where it is. A reference item ("`sync`: copies new rows") stays compact:
   do not give it a subject and verb it did not have. Tables, code and numbering are untouched.
6. **Leave what reads well.** A plain full sentence stays in the writer's words. A change must make the unit
   shorter or clearer; a change that only makes it different is reverted.

Then read every sentence of the rewrite aloud, or as if aloud. Any sentence a careful person would not say that
way is not finished, even if no check names it. Steps 3 and 4 are where most real documents need the work, and
skipping them because every check is already clear is the commonest failed edit.

A blockquote the writer uses as a note or callout ("> Amended 3 May: ...", "> Note: ...") is their own prose
and is edited like the rest. Only words in quotation marks, or attributed to someone else, are a quotation.

For pasted text, the reply always ends with the whole rewrite, even when it was also saved to a file. Write
each paragraph and each list item on one line. Do not carry over line breaks that fall
in the middle of a sentence.

### Pass 3: the check

First the ledger. For every unit marked "says something", find where it is now and confirm five things. If one
fails, restore the writer's wording for that part.

1. **Present.** The assertion is there, with its reason if it had one.
2. **Same scope.** Each qualifier still attaches to the word it attached to. "Independently audited, encrypted
   backups" says who audited them; "encrypted backups you can audit independently" moved "independently" onto
   the reader.
3. **Same strength.** "Is still open" is not "is unfinished". "Was ruled out" is not "looked unlikely".
   "Addresses" is not "fixes". "Concentrated in" is not "mainly in".
   "Recommends" is not "will". The writer's exact verb for a finding, a status or a decision is a term: keep it.
4. **Same time and actor.** "A year earlier" is fixed to the document's date; "a year ago" moves with the reader.
   "Two tests were rewritten" says this change did it; "two tests now cover" does not. A description does not
   become an order, and an order does not become a description.
5. **Nothing new.** No "so", "because" or "which means" the writer did not write. No "I", "we" or "you" the
   writer did not use. No gloss on their shorthand: "slow/unreliable on mobile" may become "slow or unreliable
   on mobile", never "slow, which makes it unreliable on mobile".

Then the instrument. Save the rewrite and run `compare.mjs original.md rewrite.md --tighten`. Read every line
under "Tighten checks" and act on it:

- **Length FAIL, or longer than the original.** Every added word must be a verb, article or link that finishes
  a clipped note. Look at the sections it lists as grown and the linking words it lists as added, and cut the
  rest: repeated sentence openers, "that is because", "too", "also", a longer phrase for a plain word.
- **Shape FAIL.** Put back the list, label or heading. Shorten the list item it names to its original length
  or less.
- **Filler FAIL.** Take the phrase out. "X is cached for a day. That is because it shows today's date" becomes
  "X is cached for a day because it shows today's date".
- **Density FAIL.** Split the sentence it quotes, or make its run of items a list. A sentence stays long only when splitting would separate a
  condition from the thing it limits, or when it is a quotation; then it is named in the reply with that reason.
- **Notes FAIL.** Write each line it quotes as a sentence. A line it quotes that already has a verb the script
  did not know stays, and the reply says so. Notes in list items are listed too: finish the ones a reader
  would stumble on and leave reference items compact.
- **To check.** Each added linking word must state a link the original states. Take out each person the
  original never used. Rewrite a sentence that opens like the one before it. Read aloud each long sentence left
  word for word; if you trip, it needs step 2 or 4. If most sentences are word for word as the original, go
  back to steps 3 and 4 before calling the edit light.

Run it again after each fix. Stop when it says "all clear", or after three runs. Anything still failing is
reported in the reply, by name, with the reason: "one sentence is still 34 words because its condition cannot
be separated from the rule". Never report a check as clear that the instrument did not clear.

If the original already reads as a careful person wrote it, the edit is small and the reply says so. Padding
is not added to show work.

If scripts cannot be run, count the words yourself, walk the four outcomes by hand and say the numbers are
missing.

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
carrying four ideas, a phrase from a planning meeting, or a noun stack that can be read two ways. The edit is
to split, to finish the notes and to say it plainly, adding only the words a sentence needs.

| Original | Edit | Words |
| --- | --- | --- |
| "Every report page is built ahead of time and served from the cache to visitors and members alike, which is safe because nothing on those pages depends on who is asking, and it is refreshed by the nightly job." | "Every report page is built ahead of time and served from the cache, to visitors and members alike. That is safe because nothing on those pages depends on who is asking. The nightly job refreshes it." | 39 to 36 |
| "The panel shows the owner; the date it was last synced; any rows that failed, with the reason; and a retry button, admins only." | "The panel shows:" then four list items: "the owner", "the date it was last synced", "any rows that failed, with the reason", "a retry button, admins only" | same |
| "This amendment was made so as to address the chronic defects in the spatial arrangement of the settings screen." | "This amendment addresses long-standing problems in the layout of the settings screen." The verb stays: "fixes" would claim more. | 19 to 12 |
| "No plan rating, scoring or advice." | "Never rate or score plans or give advice." The nouns get their verbs back. | 6 to 8 |
| "The quota remains unset. The audit remains open. Exports remain off. Old rows remain labelled as legacy." | "The quota is still unset and the audit stays open. Exports remain off. Old rows keep their legacy label." Each keeps what "remains" said; none repeats. | 17 to 19 |
| "Editor approval is a requirement prior to report publication." | "An editor must approve a report before it is published." | 9 to 10, paid for elsewhere |
| "Brief consent is recorded." (the brief is a document) | "Consent to the brief is recorded." | 4 to 6, paid for elsewhere |
| "- `map`: clicks from the entry page to every page; unreachable pages" | Leave. A compact reference item is not a fault. | same |
| "**Sync.** Fixed race on reconnect (dropped edits)." | "**Sync.** Fixed a race on reconnect that dropped edits." | 7 to 9 |
| "Unit 8 of 8; browser 3 of 3; lint clean." | "Unit tests pass 8 of 8 and browser tests 3 of 3. Lint is clean." | 9 to 14 |
| "Header: account name. Two panels, stacked on phones." | "The header shows the account name. Below it are two panels, stacked on phones." | 8 to 14 |
| "Exports: CSV, JSON; PDF later." | "Exports come as CSV or JSON. PDF will follow later." | 5 to 10 |
| "Summary: totals by month; top five customers; open invoices" | "The summary shows totals by month, the top five customers and open invoices." One verb carries all three. | 9 to 13 |
| "Attribution and licence limits matter: link, don't copy." | "Credit the source and respect its licence: link to it, don't copy it." | 8 to 13 |

What the edit added beyond a verb, an article or a stated link is padding. Look for:

- A sentence opener that repeats the one before ("It shows... It also shows...", "These are... These are...").
- A linking phrase the original did not need: "that is because", "this means", "too", "yet", "also".
- A subject and verb given to a reference list item that was clear without them.
- A longer phrase for the writer's plain word: "worldwide" stays "worldwide", not "by anyone, anywhere".
- A narrated result: "`lint` clean" does not become "`lint` was run and came back clean".

What stays exactly as it is:

- Bold labels on list items and paragraphs, names of buttons and screens, headings, links, code and numbering.
  A reader scans by them. Keep the label and edit what follows it; never fold a label into the prose, drop its
  bold or turn it into a heading.
- A list stays a list. Its items keep one form: if they describe, do not turn some into instructions.
- The writer's person and mood, in both directions. A description ("rows are checked against the filing") does
  not become an order ("check rows against the filing") or a requirement ("has to be"). No "I", "we" or "you"
  appears that was not there.
- Precise status words. In a status note, "remains" may carry "this was checked and has not changed". "Survives
  as a possibility, not a finding" is the writer's exact strength. Keep both.
- A reason given by a colon or dash still reads as a reason after a split.

Then read the rewrite aloud, or as if aloud. Rewrite any sentence you stumble on, and check once more that no
rule gained a limit it did not have ("No ratings" has not become "Public pages give no ratings").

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
- **Meaning in structure.** A numbered list of steps stays a numbered list. A table stays a table. A bold
  question used as a label ("**Why now?**") is the exception: write the answer as a sentence.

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

1. `compare.mjs before.md after.md --tighten`. Lost or altered facts must be none, and the tighten checks must
   be clear; fix the edit, not the report. If a fact was cut on purpose (a repeated figure, an aside), name it.
   Sort every sentence it lists as not carried over against the ledger.
2. Look at "New in the after". Anything listed there came from you. Remove it unless it is a reworded form of
   something the writer said.
3. Look at findings the edit added. An edit should not introduce patterns.
4. Report: what changed in two or three sentences, the before-and-after table, the facts line, the tighten
   checks with any that still fail and why, and any questions for the writer in one batch.

## How much to cut

There is no target. Report the change in length; do not aim for one. Formulaic drafts often lose a third or more because
whole sentences go. A careful writer's draft may lose a tenth. If an edit removes more than half, say what kind of
material went, so the writer can check nothing they valued was padding only to you.

## When the request is to seem human

Requests to make text "undetectable", to "pass" a detector, or to hide that a model helped where a school,
publisher or employer requires disclosure are declined in one line. The instrument cannot say who wrote a text,
and no edit can promise what a detector will do. Offer what this skill does: make the writing clearer and more
the writer's own. That is a different job with a different test.
