---
name: write
description: Use only when the user explicitly invokes /write or $write. Checks, tightens or rewrites English prose using a deterministic instrument that measures readability, formula patterns, plain language and consistency, and proves an edit kept every fact with before-and-after numbers. Jobs are check, tighten, plain, voice, words and agent-docs; a bare /write shows the menu. Ordinary writing or editing requests must not activate it.
disable-model-invocation: true
argument-hint: "[check | tighten | plain | voice | agent-docs] <file or pasted text>"
metadata:
  short-description: Check, tighten or rewrite prose, with numbers that show what changed and that every fact survived
---

# Write

The person has a piece of writing and wants it clearer. They get one of two things. A check tells them what a
reader would trip over, with line numbers and the three fixes worth making first. An edit gives them the rewritten
text, a table of numbers before and after, and a line saying whether every fact survived.

`<skill>` is the folder this file is in. `scripts/prose.mjs` and `scripts/compare.mjs` need only Node 18 or later
and work offline. They read Markdown, MDX and plain text. They are for English; say so if the text is in another
language and edit by hand without the numbers.

## Jobs

| Job | What it does |
| --- | --- |
| `check` | Reports only. Runs the instrument and leads with what a reader would trip over, three fixes first. Never rewrites. |
| `tighten` | Edits for clarity and length. Keeps every fact and the writer's voice. Shows the numbers and any lost facts. |
| `plain` | Rewrites for a reader outside the field: terms defined, what happened and what it means first, detail underneath. |
| `voice` | Learns the writer's voice from their samples into a short style note they approve, then applies it. |
| `words` | Interface wording is not this skill's job. Hand it to `/keen words` in one line. |
| `agent-docs` | Checks or rewrites instructions an AI agent will read: a skill file, AGENTS.md, a prompt. |

A bare `/write` shows this menu in a few lines and suggests one job from what was pasted or named: a draft with no
request gets `check`; "too long" or "make this better" gets `tighten`; a named non-expert reader gets `plain`;
samples plus "sound like me" gets `voice`; a SKILL.md, AGENTS.md or prompt gets `agent-docs`; a button label or
error message gets the hand-off. Ask which to run. When the job is named, run it without asking.

Read `references/editing.md` before `tighten`, `references/plain-language.md` before `plain`,
`references/voice.md` before `voice`, and `references/agent-docs.md` before `agent-docs`. Read
`references/rules.md` when a finding needs explaining or a rule looks wrong for the text.

## Gates

- Never invent a fact, a number, a quotation or a source. A claim with no source is reported, not given one. Take out the empty credit ("experts agree", "studies show") and keep what was claimed as a plain statement. Keep every claim and reason; cut every slogan (`references/editing.md` has the test).
- `check` never rewrites. Suggest the fix in words; change nothing.
- An edit is not finished until `compare` has run and the reply says what it found. Lost or altered facts must be
  none. If one was cut on purpose, name it and say why. If the after has a new fact, remove it or ask.
- The score measures formula and density. It does not measure truth, the quality of the ideas, or who or what
  wrote the text. Never use it, or any finding, to say a text was or was not written by a person.
- Do not promise that text will pass a detector, and do not help pass off machine-written text as a person's own
  where disclosure is required. Decline that framing in one line and offer to make the writing clearer.
- Do not "humanise" by adding errors, slang, filler or invented personal detail.
- Never imitate a named living author's distinctive voice for publication as theirs.
- No review pass by another model unless the person asks.

## How to edit

The instrument finds patterns. It cannot tell what the piece is for, so the order of work matters more than the
rule list.

1. Read for the point. Write down, in one sentence, what the piece says. If you cannot, say so; for `check` that
   is the first finding, and for an edit ask the writer what the point is before changing anything.
2. Cut before polishing. Remove what repeats, announces or decorates: openers, closers, signposts, the second
   example that makes the same point. Polishing a sentence that should not exist wastes the edit.
3. One idea per sentence. Split at the second idea. Put the known thing first and the new thing last.
4. Keep the writer's terms. Their name for a thing stays their name. Do not swap in synonyms for variety, and do
   not replace their plain word with a grander one.
5. Leave what is right. A passive is fine when the actor does not matter. A list of three real things is a list.
   A finding is a question about the sentence, not an order.
6. Do not trade one formula for another. Replacing every dash with a semicolon, or "not X but Y" with "rather
   than X, Y", fixes the count and not the sentence.

## Run it

```bash
node <skill>/scripts/prose.mjs <file | folder | glob>        # or pipe text in
node <skill>/scripts/prose.mjs draft.md --json > before.json
node <skill>/scripts/prose.mjs draft.md --baseline before.json
node <skill>/scripts/compare.mjs before.md after.md
```

`--only` and `--skip` take rule ids; `--max 0` lists every finding; `--terms <file>` holds `allow: term` and
`flag: term -> plain word` lines for the writer's own vocabulary; `--list-rules` prints every rule with what it
matches and what it leaves alone. Exit code 0 means nothing to fix, 1 means findings, 2 means a usage error.

For an edit: keep an untouched copy of the original first. In a repository put it in the primary checkout's
ignored `.artifacts/write/`; for pasted text use a temporary folder. Edit, then run `compare` on the pair. If it
reports a lost or altered fact or a new finding, fix the edit and run it again. Edit files in place only when the
person named a file; for pasted text, reply with the rewrite.

## What the person gets back

Plain English first, proof they can see, and one approval at most.

- `check`: one sentence on what the piece says and whether it gets there. Then the three fixes, each with a line
  number and the offending words. Then the numbers in one line: words, grade, share of long sentences, score.
  Offer `tighten` or `plain` as the next step. Details (every finding by rule) go underneath.
- `tighten`, `plain`, `voice`: what changed in two or three sentences. Then the table from `compare`: words,
  grade, longest sentence, score, before and after. Then "Facts: all N kept" or the list of what was lost. Then
  anything the person must decide, batched. The rewritten text or the file path comes last.
- Say what is due next when it applies: `compare` after any further hand edit, `check` again if a section was
  added, `agent-docs` if the file is one an agent reads.

Naming the job is the approval. Ask a question first only when the answer changes the edit: who the reader is for
`plain`, and approval of the style note for `voice`.

## Traps

- Do not write to the score. A text can score 100 and say nothing. Report the score; never set it as a target.
- Short texts swing. Under about 150 words, give the findings and leave the score out of the summary.
- Quoted material and code are not scored and must not be edited. A quotation is a fact: keep it word for word.
- The instrument reads the patterns in its own examples as findings when they are not in quote marks or code.
  That is expected in a style guide; `--skip` the rule or quote the example.
- Passive voice, undefined initialisms and the consistency rules are questions. Raise them; do not auto-fix them.

Sources: Orwell, "Politics and the English Language" (1946); Strunk and White, *The Elements of Style*; Williams
and Bizup, *Style: Lessons in Clarity and Grace*; the US Federal Plain Language Guidelines (plainlanguage.gov);
GOV.UK content design guidance; Flesch (1948) and Kincaid et al. (1975) on readability; Pinker, *The Sense of
Style* (2014); Kobak et al., "Delving into LLM-assisted writing in biomedical publications through excess
vocabulary" (Science Advances, 2025); Liang et al., "Monitoring AI-Modified Content at Scale" (ICML 2024);
Anthropic's and OpenAI's published prompt-engineering guidance for `agent-docs`.
