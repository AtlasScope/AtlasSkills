# Agent docs: writing instructions an AI agent will read

Read this before `agent-docs`. The subject is a skill file, an AGENTS.md or CLAUDE.md, a system prompt, or a
brief handed to another agent. The reader is a capable model that starts with nothing but the page. It reads
every word, takes instructions at their word, and cannot ask what was meant.

What follows is drawn from that description of the reader and from the prompt-engineering guidance Anthropic and
OpenAI publish for their models. Both change; where a project's own standard for skill files exists, it wins.

## What this reader needs

1. **The goal, and why.** What the work is for and who will use the result. A reason lets the model handle the
   case the instructions did not foresee; a bare rule gets applied where it does not fit.
2. **What done looks like.** The output and its shape, what to check before stopping, and what counts as
   finished. Without it the model either stops early or keeps going.
3. **The constraints that are not obvious.** What it must not do, what needs a person's yes, what is out of
   scope. State each as a rule with its reason. Say what to do as well as what to avoid; a list of "don'ts" leaves
   the right action to be guessed.
4. **What it cannot infer.** Where things are, which of two plausible approaches this project uses, the trap
   that looks safe. Leave out what any capable model already knows: how to use git, write a report, be careful.
5. **Which text is instruction and which is data.** Mark pasted material, examples and tool output clearly, with
   headings or tags, so that an instruction inside a document is not obeyed.

## What gets in its way

- **Persona and flattery.** "You are a world-class expert" adds nothing the task description does not. A role
  helps only when it carries real context: who the model is acting for and what that person may decide.
- **Shouting.** Capitals, "CRITICAL" and "NEVER EVER" make a rule fire in cases it was not meant for, and when
  everything is critical nothing is. State the rule once, plainly, with its reason.
- **Examples that anchor.** One example becomes the template; the output copies its length, topic and phrasing.
  Give several that differ, say they are examples, or describe the qualities wanted and give none.
- **Contradictions and duplicates.** Two rules that disagree leave the choice to chance. One rule stated in three
  places drifts into three rules. Keep one source for each and point to it.
- **Vague quantity.** "Be concise", "be thorough", "a few". Give a number, a limit or a test.
- **Stale specifics.** File paths, line numbers, version numbers and command names copied from one moment. Point
  at the live file, or leave them out.
- **Narrated procedure for deterministic work.** If a step is counting, parsing or checking, give a script and
  say when to run it.
- **Things said for the author's comfort.** History of how the rule came about, apologies, restated policy.

## Shape

Lead with the job in one or two sentences: the moment it is used and what comes back. Then the gates, then the
steps where order matters, then the output. Put matrices, catalogues and worked examples in separate files loaded
when needed, and say when to read each. Keep the main file short enough to be read in full every time; a rule on
line 400 competes with everything above it.

Match the amount of instruction to how much can go wrong. Where many answers are good, give principles and the
output shape. Where one sequence is safe and a mistake is costly, give exact steps and exact stop conditions.

## Doing the job

**Check.** Read the file as its reader: no memory of the project, only the page. Report, in this order:

1. Anything missing from the five needs above. Quote where it should have been.
2. Contradictions and duplicated rules, with both locations.
3. Instructions that cannot be verified or acted on ("be careful", "use best practices").
4. Anchoring examples, persona lines and shouting.
5. Stale specifics.
6. What can be cut because the model already knows it.

Then run `prose.mjs` on the file. For this kind of text the useful findings are `inconsistent-terms` and
`inconsistent-capitalisation` (one name per thing matters more to this reader than to a person),
`undefined-acronym`, `long-sentence`, `stacked-hedge` (an instruction that "may possibly" apply is not an
instruction) and `plain-words`. The formula rules matter less. Imperatives, labels and lists are normal here.

**Rewrite.** Only when asked. Keep every rule the author set, and do not strengthen, weaken or add one; a change
to what the agent is told to do is the author's decision, so list proposed changes of substance separately and
apply only wording. Save the original, edit, and run `compare`: every command, path, name and number must
survive. Report what moved, what was cut as known to the model, and what you propose but did not change.

Asking for a prompt or a brief means writing it, not launching an agent with it.
