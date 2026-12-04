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

## The order of an edit

Work from large to small. Each pass makes the next one shorter.

1. **Cut what should not exist.** Openers that set a stage. Closers that repeat. Signposts. The paragraph that
   says again what the last one said. The second and third example of one point. Praise for the thing being
   described. Everything in `rules.md` under formula patterns is a candidate for deletion, not rewording.
2. **Put the point first.** The sentence from step 2 above, or the writer's version of it, belongs in the first
   paragraph. Background follows the point.
3. **Fix the sentences that remain.** One idea in each. Split at the second idea, usually at "and", "which" or
   a dash. Make the subject the person or thing that acts, and put the action in the verb (Williams and Bizup).
   Open a sentence with what the reader already knows and end it on what is new; the end is where stress falls.
4. **Fix the words.** Short word for long where the table offers one. Delete intensifiers. Keep one hedge where
   the doubt is real and say what the doubt is. Replace a praise word with what the thing does.
5. **Read it through once as the reader.** Does each sentence follow from the one before? Vary sentence length
   where five in a row are the same. Stop.

## What must survive

- **Every fact.** Numbers, dates, amounts, names, URLs, code, quotations. `compare` checks these. A fact may
  move, and a number may change form ("three" to "3"), but it may not vanish or change value.
- **Quotations word for word.** A quotation is evidence. Do not tidy it.
- **The writer's terms.** If they call it a "workspace", it is a workspace every time. Do not introduce a synonym
  for variety, and do not replace their plain word with a more formal one.
- **The writer's voice.** Keep their person (I, we, you), their contractions, their habit of short or long
  sentences, their humour if it carries meaning. `tighten` removes padding, not personality.
- **Every claim, and no slogan.** A claim says something a reader could check or act on: "teams that review
  code ship fewer defects", "costs rose because of the export engine", "the goal is progress". Keep each one,
  said once, in plain words. A slogan only signals a mood: "pricing is a promise", "the benefits are real",
  "this release is about time", "a new chapter". Cut slogans whole. The test: if the sentence were false, would
  anyone be able to tell? If not, it is a slogan.
- **A list of praise is one claim at most.** "Clarity, consistency and confidence" or "simpler, fairer and more
  powerful" keeps only the item the text goes on to support. If it supports none, cut the sentence.
- **Reasons stay.** A sentence that says why something was done ("we are raising prices to cover costs") is a
  claim even when it was wrapped in a contrast. Unwrap it and keep the reason.
- `compare.mjs` lists sentences that were not carried over. Sort each one in the report as slogan (cut) or
  claim (put its point back).
- **Labels that are formula.** A bold question used as a label ("**Why now?**") is question-then-answer in
  disguise. Write the answer as a sentence.
- **The claims, at their strength.** Do not turn "we think" into "it is" or "often" into "always". Removing a
  second hedge is fine; removing the only one changes what is claimed.
- **Meaning in structure.** A numbered list of steps stays a numbered list. A table stays a table.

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
   was cut on purpose (a repeated figure, an aside), name it.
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
