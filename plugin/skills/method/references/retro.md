# Retro: what went wrong, why, and what would stop it next time

The user invokes this after a session that cost more than it should have: repeated attempts, a wrong turn, something broken or claimed done that was not. They want to know what happened and to leave with a small number of lasting changes. A promise to be more careful is not a change.

## Gates

- **Evidence from the record, not from memory.** Go back through the conversation, the commands run, the diffs and the commit history. Quote or point at the moment for each finding. If part of the session is no longer visible to you (it was compacted or happened elsewhere), say which part and do not reconstruct it.
- **Blameless, in both directions.** Describe what was done and what made it look reasonable at the time: what was known, what the instructions said, what the tools reported. Do not write "I was careless", and do not write "the request was unclear" as a way of moving the fault to the user. The question is which condition, if changed, would have produced a different action.
- **No single root cause.** Asking "why" five times down one line produces one tidy chain and one culprit, and real failures seldom have that shape. Ask how each step came about and expect several contributing conditions. Follow more than one branch.
- **Propose, then wait.** Changes to standing instructions, hooks, scripts or checks are shown as exact edits and applied after one yes for the list.

## Method

1. **Timeline.** List the session's turning points in order, each with its evidence: the request, the first wrong step, each correction, where time went. Mark where the user had to step in. Five to ten lines.
2. **What went wrong.** Group the turning points into at most four problems, each stated as an outcome the user would recognise ("the fix was reported as done before it was tested").
3. **How it came about.** For each problem, write the conditions that led to it. The usual ones in agent work:

   | Condition | What it looks like | What tends to fix it |
   |---|---|---|
   | Missing instruction | Nothing in the repository says how this is done here | One line in the repo's agent instructions, in the section where it would be looked for |
   | Ambiguous or conflicting instruction | Two readings were possible, or two rules disagreed | Rewrite the rule with its test; delete the loser |
   | Instruction present, not followed | The rule exists and was read | A check that fails, a hook, or a script. More words or capital letters rarely help |
   | Unverified assumption | A guess about the code, the data or the tool was treated as fact | A cheap check done first, written into the procedure that needs it |
   | Tool trap | A command succeeded but did something else, or output was cut off | A wrapper script, a safer flag, or a note at the point of use |
   | Lost context | A decision made earlier was forgotten after a long session | Write decisions to a file as they are made |
   | Wrong scope | More, less or other than what was asked | Restate the task in one line before starting; ask when two readings differ in cost |

4. **What went well, and where luck helped.** One or two lines each. A near miss that was caught by chance is a finding: next time it may not be.
5. **Choose the changes.** Pick at most three. Prefer, in this order:
   1. A check that makes the mistake fail loudly: a test, a CI step, a hook, a lint rule.
   2. A script that does the error-prone step the same way every time.
   3. An edit that removes the cause: delete a stale or conflicting rule, fix a misleading name or document.
   4. A new line of instruction. Every line in a file that is read on every task takes attention from every task, so add one only when nothing above fits, and put it where it will be read at the moment it applies.

   Reject any change that amounts to "remember to". If a problem has no change worth making, say so; not every problem earns one.
6. **Write each change so it can be applied.** The file, the exact text or code, who applies it, and how to tell it worked (ideally by replaying the failing moment).
7. After the user says yes, make the changes. Run `node scripts/check-agent-doc.mjs <file>` on any agent document you edited, and confirm you did not introduce a contradiction or a dead path. The checker resolves links and paths from the file's own folder, so run it on the file where it lives: a copy checked from a temporary folder reports paths as missing that are fine. Before the yes, a proposed edit is read by eye; say the checker has not run on it yet.

## What comes back

```text
What happened: <two or three sentences, outcome first>.
What it cost: <time, retries, anything broken or shipped wrong>.

Why:
1. <Problem>. <The conditions behind it, with the moment it showed>.
2. ...

What went well / where we got lucky: <one or two lines>.

Changes I recommend (say yes to apply all, or name the ones you want):
1. <Change in plain words>. Stops: <which problem>. Where: <file>. Proof it works: <how>.
2. ...

Not worth changing: <anything deliberately left alone, and why>.
```

Keep it to a screen. Exact diffs go under a "Detail" heading.

## Traps

- **A fix for the last failure only.** Ask whether the change would have caught the two nearest variations of the mistake. If it only matches this one case, widen it or drop it.
- **Instruction pile-up.** Three retros that each add two rules leave a file nobody follows. When adding a line, look for one to delete.
- **Hindsight.** "It should have been obvious" describes what is known now. Write what was visible then.
- **Confusing the trigger with the cause.** The command that broke things is the trigger. The cause is why running it looked safe.

## Sources

- John Allspaw, "Blameless PostMortems and a Just Culture", Etsy Code as Craft, 22 May 2012. https://www.etsy.com/codeascraft/blameless-postmortems
- John Lunney and Sue Lueder, "Postmortem Culture: Learning from Failure", chapter 15 in *Site Reliability Engineering*, Google. https://sre.google/sre-book/postmortem-culture/
- "Example Postmortem", appendix D in *Site Reliability Engineering*, Google. https://sre.google/sre-book/example-postmortem/
- Taiichi Ohno, *Toyota Production System: Beyond Large-Scale Production*, Productivity Press, 1988. ISBN 0-915299-14-3.
- Alan J. Card, "The problem with '5 whys'", *BMJ Quality & Safety* 26(8), 2017, 671-677. https://doi.org/10.1136/bmjqs-2016-005849
- John Allspaw, "The Infinite Hows (or, the Dangers Of The Five Whys)", Kitchen Soap, 14 November 2014. https://www.kitchensoap.com/2014/11/14/the-infinite-hows-or-the-dangers-of-the-five-whys/
- Anthropic, "Best practices for Claude Code". https://code.claude.com/docs/en/best-practices
