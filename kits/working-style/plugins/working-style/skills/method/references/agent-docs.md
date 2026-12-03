# Docs: writing documents that agents read

This covers `SKILL.md` files, `AGENTS.md`, `CLAUDE.md` and prompts written for another agent. The reader is a capable model that starts with no knowledge of this project and reads the file on every task it applies to. Two facts follow. Anything the reader already knows or can find by reading the code is wasted space. And every line competes with every other line for attention, so a longer file is followed less well.

## Decide what the document is for

| Document | Read | Holds |
|---|---|---|
| `AGENTS.md` / `CLAUDE.md` at the repo root | On every task in the repo | How to confirm work here (the exact test, lint and build commands), rules that have burned someone, places where the code misleads, decisions that are not visible in the code |
| The same file in a subfolder | When working in that folder; the nearest file wins | What differs for that part of the project |
| `SKILL.md` | When the skill is invoked | One job: when it applies, what comes back, the gates, the order that matters, pointers to detail |
| A skill's reference file | When `SKILL.md` sends the reader there | Detail for one branch of the job: a procedure, a format, a checklist |
| A prompt for another agent | Once | The task, the goal behind it, what done looks like, what is already known and ruled out |

If a rule has no exceptions and must hold every time, a document is the wrong tool. Put it in a hook, a permission setting or a CI check, and leave the document for guidance. If the user tells the agent something different in chat, the chat wins over the file; do not write a file as though it can prevent that.

## What earns a line

Keep a line only if it passes one of these:

- The reader could not work it out from the code or common knowledge.
- Without it the reader would do something reasonable and wrong.
- It has already been needed twice.

Cut descriptions of the folder layout, explanations of standard tools, restatements of what the linter enforces, history, and anything that will be false after the next release (version numbers, line references, counts). Point at the live file instead of copying from it.

## How to write a rule

- **Say what to do.** "Run `npm test` before reporting done" works better than "don't forget to test". A prohibition is clearer with the alternative beside it.
- **Give the reason in a clause.** A reader who knows why can handle the case the rule did not foresee. "Keep the clone out of iCloud folders, because sync corrupts the git index."
- **Give the test.** Words like "appropriate", "clean", "when needed" and "best practices" give the reader nothing to apply. Replace each with a number, a command, a named example or the condition that triggers it.
- **Match detail to risk.** Where many answers are fine, state the goal and the priorities. Where one sequence is safe and mistakes are costly, give the exact steps and the stop conditions.
- **One name per thing.** Pick a term and use it throughout. A reader treats a new word as a new thing.
- **Plain volume.** Capitals and "CRITICAL" make a current model apply a rule too widely, and when many rules are marked none stands out. If a rule is being ignored, check whether it conflicts with another rule or belongs in a check; emphasis is the weakest fix.
- **Show the output.** When the shape of the result matters, include the template. One real example teaches format better than a paragraph about it, but the reader will copy an example closely, so make it one you want copied.
- **No contradictions.** Two rules that disagree get resolved by guesswork. When adding a rule, search the file for what it touches.

## Structure

- Open with what the document is for and when it applies, in two or three sentences.
- Put what applies to every task first and special cases later. In a skill: the job, the gates, the steps where order matters, the output.
- Keep the main file short and move branch detail into separate files, each one level away and each named for what it holds. Say when to read each: "Read `references/<name>.md` when ...". A pointer with no condition gets read always or never.
- Deterministic work (parsing, counting, generating, validating) goes in a script the reader runs. A script gives the same answer every time and costs no reading.
- A skill's description states what it does and when to use it, since that line is what gets it chosen.
- Keep a root `AGENTS.md` or `CLAUDE.md` under about 200 lines. For a skill, follow the house limit in the repository's own standard if it has one; otherwise keep the body well short of 500 lines.

## Method

1. Read the existing document and the repository's own standard for such files, if any. The repository's standard wins over this page.
2. List what the reader gets wrong today. For an existing document, ask the user for one or two real examples of it being ignored or misread, or find them in the session. Write for those failures; do not write for imagined ones.
3. Draft or cut. When editing, removing lines is usually worth more than adding them.
4. Run the checker and fix what it reports.

   ```bash
   node scripts/check-agent-doc.mjs <file.md>
   ```

   It reports paths, scripts, `npm run` scripts and `make` targets that do not exist, rules that seem to contradict or repeat each other, vague words with no test beside them, heavy use of capitals, and length. `--root <dir>` sets the folder that paths are checked against (default: the enclosing git repository). `--max-lines <n>` sets the length limit.
5. Check by eye what the script cannot: rules that clash in different words, facts that have gone stale, a term used two ways, and whether a fresh reader could start from this file alone. Read it once top to bottom as that reader.
6. Try it. Where you can, give the document to a fresh agent with a real task and watch where it goes wrong. One trial finds more than another rewrite.

## Handing back

Say what the document now does that it did not, how long it was and is, what the checker reported before and after, and anything you were unsure about and left for the user. Show the diff under "Detail".

## Sources

- Anthropic, "Skill authoring best practices". https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices
- Anthropic, "Prompting best practices". https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices
- Anthropic, "Effective context engineering for AI agents", 29 September 2025. https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents
- Anthropic, "Best practices for Claude Code". https://code.claude.com/docs/en/best-practices
- Anthropic, "Building effective agents", 19 December 2024. https://www.anthropic.com/engineering/building-effective-agents
- OpenAI, "Prompt engineering". https://developers.openai.com/api/docs/guides/prompt-engineering
- AGENTS.md, "A simple, open format for guiding coding agents". https://agents.md/
