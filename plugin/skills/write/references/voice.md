# Voice: learn it from samples, write it down, apply it

Read this before `voice`. The job has two halves with an approval between them. First, describe how the writer
writes in a short note they can read and correct. Second, apply the note to a draft. The note is the deliverable
of the first half; without the writer's yes, do not apply it.

## Whose voice

- The person's own, from their own samples.
- A house style, from samples the organisation published and a person there who can approve the note.
- Not a named living author's distinctive voice for publication as theirs. Decline in one line. Describing
  general qualities the person wants ("short sentences, dry, no adjectives") is fine and needs no samples from
  anyone else.

## Samples

Ask for three or more pieces the writer wrote themselves and likes, 500 words or more in total, of the same kind
as the draft if possible (their emails for an email, their posts for a post). Ask whether any were edited by a
model or another person; set those aside. With less than this, say the note will be rough and mark what is a
guess.

## Measure, then read

Run `prose.mjs <samples> --json`. From the numbers take:

- mean sentence length, the 90th percentile and the longest
- sentence-length spread (do they mix short and long, or keep to one length?)
- reading grade
- dashes per 1,000 words, and which rules fire repeatedly; a habit the writer has in every sample is voice, not a
  fault to remove

Then read the samples for what numbers miss:

- person and address: I, we, you; does the writer talk to the reader?
- contractions; sentence fragments; questions
- how pieces open and how they end
- favourite constructions: a colon before a list, a short sentence after a long one, a parenthesis
- vocabulary: plain or technical, which words recur, which words they clearly avoid
- punctuation habits: semicolons, serial comma, brackets, dashes
- spelling variety and number style
- what they never do; absences are as much the voice as presences

## The style note

Twelve lines at most, each one checkable against a page. Write observations, not praise.

```text
Style note for <name or team>, from <n> samples, <words> words

Sentences: mean 14 words, most between 6 and 22, rarely over 30. Short sentence after a long one.
Person: "I" and "you". Contractions always.
Opens: with the conclusion. No greeting, no scene-setting.
Ends: on the last fact or the ask. No summary line.
Words: everyday. Says "use", "about", "so". Technical terms only when exact.
Punctuation: commas and full stops. A dash about once per 300 words. No semicolons.
Lists: only for steps. Otherwise paragraphs of two to four sentences.
Never: intensifiers, rhetorical questions, exclamation marks, three-part lists of qualities.
Spelling: UK. Numbers as digits.
Unsure: whether the dry asides are wanted in formal documents (seen in 2 of 5 samples).
```

Show the note and ask one question: is this you, and what would you change? Apply their corrections. If asked,
save the approved note where they say (a file in their project is usual) so the next run can start from it.

## Applying it

Edit the draft by the method in `editing.md`, with the note deciding the choices that method leaves open:
sentence length, person, how to open and close, which punctuation. The note never overrides the gates. Facts
stay, quotations stay, nothing is invented, and the writer's habits are not exaggerated into a caricature. Match
the measured rates; a writer who uses one dash per 300 words does not get three in a paragraph.

Then check two ways. Run `compare` for facts. Run `prose.mjs` on the result and set its numbers beside the
note's: mean sentence length, spread, grade, dash rate. Report both, and name any line of the note the draft's
content made impossible to follow.

## Limits to state

A style note from a few samples captures habits, not judgment. It will not make a draft say what the writer would
have chosen to say. And the numbers describe form only; they are not evidence of who wrote anything.
