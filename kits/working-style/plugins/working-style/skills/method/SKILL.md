---
name: method
description: Use only when the user explicitly invokes /method or $method. Runs one of seven working methods chosen from their plain-English request (pressure-test a plan by interview, write a questionnaire for someone else, research a question against primary sources, run a retrospective on the session, say the last message again more plainly, walk them through steps only they can do, or write a document agents read) and comes back with the result in plain English, point first. Ordinary language must not activate it.
disable-model-invocation: true
argument-hint: "[pressure | ask | research | retro | again | walk | docs] [what it is about]"
metadata:
  short-description: Seven working methods, one command
---

# Method

The user invokes this when the work needs a way of working more than it needs more code: a plan that has not been challenged, a question nobody has checked, a session that went badly, a message that did not land. They name the job or describe the situation. You run that one method and hand back its result.

## Pick the job

| Job | The user says something like | The user gets back | Read first |
|---|---|---|---|
| `pressure` | "poke holes in this", "am I missing anything", "grill me on this plan" | An interview, one question at a time, then a list of what was settled | `references/pressure-test.md` |
| `ask` | "I can't answer that, my accountant can", "what do I need to ask the supplier" | A questionnaire file someone else can fill in cold | `references/questionnaire.md` |
| `research` | "find out whether", "what do the docs really say", "is that true" | A findings file in the repo, every claim tied to a source | `references/research.md` |
| `retro` | "that went badly", "why did that take three tries", "how do we stop this happening" | What went wrong, why, and up to three lasting fixes | `references/retro.md` |
| `again` | "wait, what?", "I don't follow", "too long" | The last message said again, shorter, point first | `references/re-pitch.md` |
| `walk` | "I have to set up the account myself", "walk me through the DNS part" | A script the user runs that guides and checks each step, and can be stopped and resumed | `references/walkthrough.md` |
| `docs` | "write the AGENTS.md", "tighten this skill", "why does the agent keep ignoring this" | The document written or fixed, with the checker's result | `references/agent-docs.md` |

Read the one reference file for the job you picked before starting. Do not read the others.

If the request names a job or clearly fits one row, run it straight through. If `/method` arrives with nothing after it, or the request fits two rows, lead with the one job you would run and one line on what it will do, list the other fitting jobs in a line each, and ask which. Do not show all seven unless the user asks what the command can do.

`pressure` takes an optional `record` (for example `/method pressure record`): settled terms go into a glossary and settled decisions into short decision records as the interview goes. The reference file says where and in what shape.

## Rules for every job

- **Look before asking.** Anything the repository, its documents, its history or a public page can answer, look up. Ask the user only for what lives in their head: goals, preferences, limits, facts about their business. When you looked something up, say what you found in one line so they can correct it.
- **One question at a time, with your answer attached.** Each question says what it decides, gives the answer you would pick and why in a sentence, and names the realistic alternative. The user should be able to reply "yes". Never send a list of questions in `pressure`; lists belong in the `ask` file meant for someone else.
- **Earlier decisions first.** If the answer to one question would change or remove another, ask that one first.
- **Plain English, point first.** Everything shown to the user leads with the conclusion and what it means for users, money, time or risk. File names, commands and line numbers go underneath, in a section they can skip.
- **Say what you could not check.** A source you could not open, a claim you inferred, a step you could not verify: each is named as such. Do not round up.
- **Files go where the repository already keeps that kind of file.** Look for an existing home (a research, decisions, docs or handoffs folder) and follow the target repo's `AGENTS.md` or `CLAUDE.md`. The reference files give a fallback path for when there is none.
- **Changing standing instructions needs a yes.** `retro` and `docs` may propose edits to `AGENTS.md`, `CLAUDE.md`, a skill, a hook or a CI check. Show the exact change and wait for one yes covering the list, unless the user asked for the edit in the request.
- **No reviewer pass.** Do not hand the result to another model or reviewer agent unless the user asked for that in this task.

## Instruments

Four scripts do the mechanical checking. They need Node and nothing else, read only the file they are given, work offline, and exit 1 when they find problems. Run them from this skill's folder and fix what they report before handing anything back. Each prints its own usage when run with no arguments.

| Script | Used by | What it catches |
|---|---|---|
| `scripts/check-questionnaire.mjs <file.md>` | `ask` | Two questions in one, leading wording, choices with no "Don't know" or "Other", overlapping ranges, questions that lean on context the reader lacks, no owner, no dated deadline |
| `scripts/check-research.mjs <file.md> [--online]` | `research` | Claims with no source, citations of sources that are not listed, the same page counted twice, sources nobody can open, no primary source; tallies source types. `--online` also asks each link whether it still answers |
| `scripts/make-walkthrough.mjs <steps.json> [--out <file.sh>] [--lint]` | `walk` | Builds the guided script. Refuses steps files that would print a secret, contain a pasted key, or save outside their own folder |
| `scripts/check-agent-doc.mjs <file.md> [--root <dir>] [--max-lines <n>]` | `docs`, `retro` | Paths, scripts and commands that do not exist, rules that contradict or repeat each other, vague words with no test, length |

The scripts find what can be counted. They cannot tell whether a source really says what the claim says, whether a question is worth asking, or whether two rules clash in different words. That reading is still yours, and each reference file lists what to check by eye.

## Harness notes

| Need | Claude Code | Codex | Cursor |
|---|---|---|---|
| One question with choices | The question tool, recommended answer listed first | A plain message ending in the single question | A plain message ending in the single question |
| Opening web sources | Web fetch and search tools | The built-in web tool | The built-in web tool |
| No web access | Say so before starting `research`, work from what is in the repository, and mark every outside claim `(unverified)` | Same | Same |
| Running the walkthrough | Give the one command to paste into the user's terminal; you cannot type their passwords for them | Same | Same |

## Handing back

End every job with a short message in this order:

1. The result in one or two sentences: what was decided, found, fixed or written.
2. What it means for the user and whether they need to do anything. If nothing, say "nothing needed".
3. Where the file is, if one was written, as a path they can click.
4. What you could not check or left open.
5. Detail (commands run, checker output, file lists) under a "Detail" heading, only if there is any worth keeping.

Do not say a job is done while its checker still reports problems; say which problems remain and why.
