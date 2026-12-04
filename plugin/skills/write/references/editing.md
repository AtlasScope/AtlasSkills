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

Rewording a rule about what to keep does not stop an edit losing things. Working unit by unit does. An edit is
three passes, and the middle one is the only one that writes.

### Pass 1: the ledger

Go through the original one unit at a time. A unit is a sentence, a list item, a heading or a table row. For
each, note what it asserts, in a few words: who or what, does or is what, under which condition, how firmly, as
of when. Note the reason if it gives one ("because", "so", "to"). Then mark it:

- **says something**: a fact, a claim, a reason, a rule, a step, a limit, a doubt. Most units in real documents.
  Note its form too: a plain full sentence, shorthand (a fragment, a label and a colon, a chain on semicolons,
  a slash pair), or a tangle (two ideas, a buried actor, a word that could point two ways).
- **says it again**: the same assertion as an earlier unit. Note which one.
- **says nothing**: remove the unit and the reader knows exactly as much. An opener, a closer, a signpost, a
  mood.

A unit that mixes padding and substance is marked for what it asserts, and the padding is noted. Keep the ledger
in your working notes. It is not shown unless the writer asks.

### Pass 2: the rewrite

Decide each unit's fate from its mark, then write.

- **Says nothing**: cut whole.
- **Says it again**: keep the clearer of the two, once.
- **Says something, in a plain full sentence**: leave it in the writer's words. A change has to make the unit
  clearer or shorter; a change that only makes it different is reverted. This is for sentences that already read
  well, not a licence to leave shorthand, fragments or tangles alone because touching them feels risky.
- **Says something, badly**: reshape it. The assertion stays; the form changes. The usual repairs:
  - Padding around a claim: strip the padding, keep the claim (worked examples below).
  - Two or more ideas in one sentence: split at the second idea.
  - Shorthand, a verbless fragment or a noun stack: write the sentence a person would say (table below).
  - A chain of parallel items strung on semicolons or middle dots: make it sentences, or a list with one item
    per line, each with its own qualifier still attached. Do not nest a list inside a list item.
  - The actor buried or missing where it matters: make the actor the subject and the action the verb.
  - A long word where the table offers a short one, an intensifier, a second hedge: fix the word.
- Put the point first if the piece buries it. Background follows the point.

### Pass 3: the check

Walk the ledger top to bottom against the rewrite. For every unit marked "says something", find where it is now
and confirm five things. If one fails, restore the writer's wording for that part.

1. **Present.** The assertion is there, with its reason if it had one.
2. **Same scope.** Each qualifier still attaches to the word it attached to. "Independently audited, encrypted
   backups" says who audited them; "encrypted backups you can audit independently" moved "independently" onto
   the reader.
3. **Same strength.** "Is still open" is not "is unfinished". "Was ruled out" is not "looked unlikely".
   "Recommends" is not "will". The writer's exact verb for a finding, a status or a decision is a term: keep it.
4. **Same time and actor.** "A year earlier" is fixed to the document's date; "a year ago" moves with the reader.
   "Two tests were rewritten" says this change did it; "two tests now cover" does not.
5. **Nothing new.** No "so", "because" or "which means" the writer did not write. No gloss on their shorthand:
   "slow/unreliable on mobile" may become "slow or unreliable on mobile", never "slow, which makes it
   unreliable on mobile". If shorthand is unclear, keep it and ask in the report.

Then read the rewrite once as its reader, looking for what the edit itself introduced: a fragment where there
was a sentence, choppy runs of four-word sentences, a list whose items changed form half way (some describing,
some instructing), a label left bare when its neighbours became sentences.

Run `compare.mjs` after the check when you can. Its "Sentences not carried over" list is a second look at
pass 3: every line on it is either a unit you marked "says nothing" or a mistake to fix. If scripts cannot be run,
the ledger walk is the check; say in the report that the numbers are missing.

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
| "No refunds after 30 days; no exceptions for annual plans." | Two rules. Terse is not padded. | Leave, or make sentences without changing either rule. |

A list of praise is the hard case. Ask of each item what the text does to support it. Supported items stay, said
as what the thing does. Unsupported items go. If that empties the list, the sentence goes, and the report says so.

## Shorthand is not padded, and it is not finished

Much real writing has the opposite fault to padding: notes, specs, status pages and change descriptions written
in shorthand, where every word carries a fact and no sentence has a verb. There is nothing to cut. The edit there
is to turn shorthand into sentences a person would say aloud, without touching what they assert. Leaving such
text nearly as it was is a failed edit, as much as losing a fact is.

Shorthand to rewrite as sentences:

| Shorthand | As a sentence |
| --- | --- |
| "Header: account name. Two panels, stacked on phones." | "The header shows the account name. Below it are two panels, stacked on phones." |
| "No refunds after 30 days; no exceptions for annual plans." | "We give no refunds after 30 days, and annual plans are no exception." |
| "Exports: CSV, JSON; PDF later." | "Exports come as CSV or JSON. PDF will follow later." |
| "**Sync.** Fixed race on reconnect (dropped edits)." | "**Sync.** Fixed a race on reconnect that dropped edits." |
| "the before-save validation hook" | "the validation hook that runs before saving" |
| "A click then did nothing." | "A click during that delay did nothing." |
| "Unit 8 of 8; browser 3 of 3; lint clean." | "Unit tests pass 8 of 8. Browser tests pass 3 of 3. Lint is clean." |
| "Public copy: plain, no jargon, no unconfirmed prices." | "Public copy is plain. It uses no jargon and states no price we have not confirmed." |
| "Attribution and licence limits matter: link, don't copy." | "Credit the source and respect its licence: link to it, don't copy it." |

What stays exactly as it is:

- Bold labels on list items and paragraphs, names of buttons and screens, headings, links, code and numbering.
  A reader scans by them. Keep the label and rewrite what follows it; never fold a label into the prose or drop
  its bold.
- A list stays a list. Its items keep one form: if they describe, do not turn some into instructions.
- The writer's person and mood, in both directions. A description ("rows are checked against the filing") does
  not become an order ("check rows against the filing") or a requirement ("has to be"). An order ("Check each
  name against the register") does not become a description ("each name is checked"). No "I" or "we" appears
  that was not there.
- Precise status words. In a status note, "remains" may carry "this was checked and has not changed". Vary it
  only where the same sentence would be true with "is".

Add the fewest words that make the sentence. Usually that is one verb.

- One verb can carry several fragments. "Summary: totals by month; top five customers; open invoices" becomes
  "The summary shows totals by month, the top five customers and open invoices", not three sentences that each
  begin "The summary shows".
- Three or more parallel fragments, each with its own qualifier, read best as a list under one lead-in
  sentence. That is shorter than prose and keeps each qualifier beside its item.
- Never open consecutive sentences with the same words ("These are... These are...", "It shows... It also
  shows..."). That is filler the edit added.
- A colon or dash that gave a reason must still give it after a split. "The bundle is removed: both commands
  need a browser" becomes "The bundle is removed because both commands need a browser", not two sentences with
  the link gone.
- A chain of independent statements on semicolons becomes separate short sentences, not one long sentence
  strung on commas.
- Result lines (tests run, counts, status codes) keep their verdict word and gain nothing else. "`lint` clean;
  `build` passes" may become two sentences. It does not become "`lint` was run too", which loses the result,
  or a narrated account of the run.
- A stiff phrase inside an otherwise fine sentence still gets unpacked. If nobody would say it aloud ("no
  unconfirmed prices", "trial consent", "is the first use of them"), say what it means with a verb ("states no
  price we have not confirmed", "consent to the trial", "will be the first to use them").
- An action hidden in a noun gets its verb and its actor back, even when the sentence is grammatical. "Report
  publication requires editor approval" becomes "A report is published only after an editor approves it".
- Put back the articles shorthand dropped: "the fund list, the watchlist and exports", not "fund list,
  watchlist and exports", when the items are named things in a sentence.
- When the original says one thing twice in a sentence ("deleted in this release, a breaking release because
  files are deleted"), say it once.
- Do not swap the writer's plain word for a longer phrase: "worldwide" stays "worldwide", not "by anyone,
  anywhere"; "unchecked by default" does not gain "its box is".

Then read the rewrite aloud, or as if aloud. Rewrite any sentence you stumble on ("the two that fail fail"),
and check once more that no rule gained a limit it did not have ("No ratings" has not become "Public pages
give no ratings").

Then compare lengths. Rewritten shorthand may run a little longer than the original, up to about a tenth. If
the rewrite is longer than that, it has padding in it: go back and take out every word that is not a verb or a
connective the shorthand left out.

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

1. `compare.mjs before.md after.md`. Lost or altered facts must be none; fix the edit, not the report. If a fact
   was cut on purpose (a repeated figure, an aside), name it. Sort every sentence it lists as not carried over
   against the ledger.
2. Look at "New in the after". Anything listed there came from you. Remove it unless it is a reworded form of
   something the writer said.
3. Look at findings the edit added. An edit should not introduce patterns.
4. Report: what changed in two or three sentences, the before-and-after table, the facts line, and any
   questions for the writer in one batch.

## How much to cut

There is no target. Report the reduction; do not aim for one. Formulaic drafts often lose a third or more because
whole sentences go. A careful writer's draft may lose a tenth. If an edit removes more than half, say what kind of
material went, so the writer can check nothing they valued was padding only to you.

## When the request is to seem human

Requests to make text "undetectable", to "pass" a detector, or to hide that a model helped where a school,
publisher or employer requires disclosure are declined in one line. The instrument cannot say who wrote a text,
and no edit can promise what a detector will do. Offer what this skill does: make the writing clearer and more
the writer's own. That is a different job with a different test.
