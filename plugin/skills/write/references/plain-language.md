# Plain: rewriting for a reader outside the field

Read this before `plain`. The job is a rewrite, not a trim: the same facts, arranged for someone who does not know
the subject and has no duty to finish reading. The basis is the US Federal Plain Language Guidelines, GOV.UK
content design guidance, and Pinker on the curse of knowledge: the writer cannot easily imagine not knowing what
they know, so terms, steps and reasons that feel obvious go unsaid.

## Ask once

Who is the reader, and what will they do with this? One question, before starting, and only if the text or the
request does not already say. "Customers deciding whether to upgrade" and "a new engineer on call tonight" need
different rewrites of the same incident note.

## Shape

1. **What happened and what it means for the reader, first.** One or two sentences. A reader who stops there
   should leave with the main thing.
2. **What they need to do, if anything.** Say it as an instruction with a date or a condition. If nothing, say
   that; it is information.
3. **Why, and how it works.** Only as much as the reader needs to trust the first two parts.
4. **Technical detail underneath.** Under its own heading, for the reader who wants it and the colleague who
   will be asked. Identifiers, exact figures, commands and file names live here. Nothing is deleted; it is moved.

Headings say what the section holds, in sentence case. A heading that is a question the reader would ask works
well for guidance.

## Sentences and words

- Mean sentence length of 15 to 20 words, and few over 25 (GOV.UK). Use `prose.mjs` to see the longest.
- Address the reader as "you" and the organisation as "we". Name who does what: "We will refund you", not "A
  refund will be issued".
- Use the everyday word. The table in `scripts/lib/tables.mjs` lists the common swaps; `plain-words` findings
  show where they apply.
- Use verbs for actions. "We decided", not "a decision was made".
- One term per thing, the same every time.
- Give numbers with their unit and something to compare them with. "40 seconds, down from 3 minutes."
- Avoid idiom and metaphor that a second-language reader would have to decode.
- Use a list for steps and for parallel options, and a table for anything compared on the same points.

## Terms

For each term of art, choose one of three, in this order of preference:

1. **Replace it** with ordinary words, if nothing is lost.
2. **Define it at first use**, in a clause, in words the reader has: "the TLS certificate, which encrypts the
   connection". Then use the term freely.
3. **Move it** to the technical section, if the main text does not need it.

Spell out an initialism at first use and put the letters in brackets, or drop it if it appears once. Never guess
an expansion or a definition. If you do not know what a term means in this text, ask or leave it and flag it.

If the audience has its own vocabulary, write a terms file and pass it with `--terms`:

```text
allow: API                    # our readers use this daily
flag: idempotent -> safe to repeat
flag: upstream -> the service we depend on
```

## Checks

- Run `prose.mjs` on the rewrite. For a general reader, a Flesch-Kincaid grade near 8 or below and no
  `undefined-acronym` questions left unanswered is a reasonable sign. Report the grade; do not force it. A text
  about a hard subject may sit higher and still be plain.
- Run `compare.mjs`. A plain rewrite adds definitions, so "New in the after" will list words. Each must be a
  definition or a reworded fact, not new information.
- Read the first paragraph alone. If the reader stopped there, would they know what happened and what to do?

## What plain is not

A plain rewrite is not shorter by rule; a definition adds words. Nor is it informal, chatty or simplified to the
point of being wrong, and it keeps the caveat a careful reader needs. If accuracy and simplicity pull apart, keep the
accurate statement and explain it.
