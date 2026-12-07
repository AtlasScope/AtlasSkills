# Larger jobs: a whole codebase, many hands, more than one sitting

Use this when the work will not fit one context, will be split among helpers, or the user asked for everything or for several sittings. Below that size there are no notes, no plan document and no branch beyond what the repository already requires; the conversation is the record.

Size changes how the work is organized. It does not change the standard. The usual failure at this size is one tidy pattern stamped into every folder while the problems that cross folders stay where they were, so the design work comes first and the crossing moves come before the fan-out.

## Settle the design before work fans out

A helper can only be as deep as the direction it was given. With a budget, about a tenth of it goes here, and areas that do not depend on the central piece are dispatched as soon as their problem is named. The ones that build on it wait for its conventions.

1. **Take the inventory from Git.** `git ls-files`, grouped into areas at a depth where each area is one assignment (`scripts/measure.mjs --depth 2` lists areas with their size). Include what is easy to forget: CI configuration, root scripts, build files, test trees. This list is what "everything" is checked against.
2. **Record the starting state.** The starting commit, the project's check commands and their pass, fail and skip counts, what already fails, and which tests are flaky (when one fails, run it again before believing it; timing tests fail under parallel load and cause false alarms later). Where the system has output that can be seen from outside, capture it with `scripts/golden.mjs` as a check on the whole, and keep the cases file with the notes.
3. **Read across areas.** Who uses what, which rules are written in more than one area, which boundaries past changes kept crossing (`scripts/measure.mjs`).
4. **Name each area's worst structural problem** in a sentence that names code: "Git calls are interleaved with the decisions in six scripts", not "the biggest file". A helper told the problem goes after it. A helper told a size splits functions.
5. **Do the hardest central piece yourself**, as deep as the evidence allows. Take three to seven conventions from that real change (how a module is laid out, how options and errors travel, where effects sit, where shared code lives) and cite its commit as the worked example. Conventions come from this codebase's best code.
6. **Land the moves that cross areas first**: the shared homes and common shapes the rest will build on. Only moves that need clean internals wait until after.

Decided once, by the coordinator: what is fixed, the conventions, the crossing moves and who owns each, what counts as enough evidence, who owns each shared file (root configuration, lock files, shared exports, the notes), and each area's named problem. Helpers decide how to decompose inside their area, the names, which moves to make, and "examined and left" with a reason. A helper may propose a change to a convention. It does not adopt one alone.

## Notes a session with no memory can resume from

Git already records what changed, when, on which branch and why. The notes hold only what Git cannot, and they stay short. Do not copy commit lists or test counts into them; copied numbers go stale and then mislead.

```markdown
# Refactor notes
Start: <full commit> · Branch: <name> · Asked: <the user's words> · Budget: <their words; the deadline as a clock time>
Checks: <commands> → <pass/fail/skip at the start> · Flaky: <names> · Cannot run here: <what, why>
Evidence: <path to the golden cases and anything else kept for rerunning>

## Design
Fixed: <what outside callers observe>
Conventions: <three to seven rules> · Worked example: <commit>
Crossing moves: <M1 …> planned | landed <commit> | dropped: <why>

## Areas
<area>: changed | examined, left: <what was checked, the move considered, why it was not worth making> | waiting: <on what> | out of scope: <why> | not yet

## Open
In flight: <area → branch or worktree, started hh:mm>
Seen, not taken: <opportunity, where, what it would buy>
Looks wrong, kept: <file:line, what>
Questions for the user: <…>

## Next
<the single next action>
```

Update the notes after every landing, `Next` included, so that being cut off at any minute leaves the truth on disk.

**Where it lives.** By default, a file named `REFACTOR-NOTES.md` at the repository root, committed on the working branch with the work, so it travels with the branch to another session, worktree or machine. Remove it in the last commit, once its open items are in the final report. If the repository's rules name a place for working documents, or the user wants nothing extra committed, keep the notes in a folder Git ignores inside the repository, tell the user the path, and say that it will not travel with the branch. Do not keep notes or evidence in a temporary folder or in a place only one harness reads. A golden baseline can always be retaken from the starting commit, so the cases file is worth keeping and the baseline need not be committed.

## Briefing helpers

Start each brief as SKILL.md says: the helper reads the skill and `evidence.md` itself, and the brief adds what only you know. At this size it also carries:

- the Design section of the notes, and the crossing moves that touch its area;
- the shared files it must leave to their owner, and who outside the area reads what the area exposes;
- the known flaky tests;
- that every commit must leave the checks green, because its branch may be merged at any point;
- that the hand-back gives a reason for each file it examined and left.

A time limit you give a helper is not the job's budget. Helpers work on their own branch or worktree cut from the current integration tip, and two helpers never write the same files. The judging (choosing a design, reshaping, deciding whether behavior changed) goes to the strongest model available; a smaller one may run checks and collect numbers.

## Integrating

A green helper branch is not a green result. Land one branch at a time onto the integration branch, then rerun every check and the whole-system capture on the combined tip, against the starting commit. Compare pass counts, not only exit codes, since a test that silently stopped running also exits clean. Undo a landing that turns the checks red, and send it back with what failed.

After each round, read two or three areas side by side. If the conventions did not hold, fix the brief and recheck what was done under it, because a flaw in a brief repeats everywhere it reached. Then take the "seen, not taken" items from the hand-backs: they are the next round's list.

## Without helpers

The structure is the same, run in sequence: design and the central piece first, then one area at a time, a commit per move, the notes updated per area. When a context is filling, stop at an area boundary with `Next` written.

## Resuming

After a new session, or after the context was compacted mid-job:

1. Read the notes file from disk. A summary of the earlier conversation can be wrong about it.
2. Ask Git what is true: `git log --oneline <start>..HEAD`, `git status`, `git branch --no-merged`, `git worktree list`.
3. Settle every difference between the notes and Git before moving. A branch with commits and no hand-back gets read, then landed or dropped.
4. Rerun the checks on the current tip.
5. Keep the starting commit. If it can no longer serve as the comparison (history was rewritten, the base moved), say so, record the new comparison point beside the old one, and keep the earlier evidence.

Areas still without an outcome: group `git ls-files` the same way as the inventory, do the same for `git diff --name-only <start>..HEAD`, and every area in the first list and not the second needs "examined, left" with its reason, or is not yet done.

## Done

All of these hold:

- every area in the inventory has an outcome;
- every crossing move, and every "seen, not taken" item, is landed or dropped for a reason other than time; "no time" counts only when the clock shows it;
- the checks and the whole-system capture on the combined result match the start;
- areas read side by side show one set of conventions.

The user's budget is a limit and a sign of the depth they want. Read the clock at every landing and keep about a sixth for the final verification. Each further round comes from the list of ranked moves and reported opportunities. While that list is not empty and time remains, the next round is the crossing work, and the report waits. When the list is empty and time remains, reread the most-changed files from `measure.mjs` as they now stand, and ask of each whether its structure is different or only its functions are shorter. What that turns up is the next list. Stop early only when that reread finds nothing structural, and say what was reread.
