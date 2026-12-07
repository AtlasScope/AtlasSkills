---
name: refactor
description: Use only when the user explicitly invokes /refactor or $refactor. Ordinary talk about refactoring or cleanup must not activate it. Reshapes code so real changes get cheaper while everything observable stays the same, from one function to a whole repository, in any language. It finds what makes change expensive, makes the moves that remove it, and says what was and was not shown unchanged.
disable-model-invocation: true
argument-hint: "[plan] [what to reshape: a function, a file, a module, a pattern, or everything]"
metadata:
  short-description: Reshape code so change gets cheaper, behavior unchanged
  author: AtlasScope/atlasskills
---

# Refactor

The user types `/refactor` and what they want reshaped, in their own words. They may know the product far better than the code. They get code that is cheaper to change, behaving as it did, and a plain account of both. `/refactor plan …`, or words like just look, report or don't change anything, asks for the diagnosis and the moves you would make, with nothing edited. With no target, ask what to reshape and end the turn.

## The standard

A refactor is good when real changes get cheaper. A change that touched six files now touches one. A rule lives in one place under one name. A decision can be read and tested apart from the reads and writes around it. A piece of state has one writer. A layer that only forwarded is gone. Someone new to the code can find where each thing lives and why each odd case is there. Judge the result by that, at any size.

Two kinds of work get there, and a good refactor does both. Layout makes the code easy to find your way around: each file has one job, a command line sits apart from the logic it runs, a long function reads as named steps, and things that change together sit side by side. Structure makes a change land in one place: the moves below. Layout alone leaves smaller pieces around the same tangle. Structure alone leaves a clean idea buried in a 900-line file.

One thing is fixed: what callers and users of the target can observe. Results, errors and their text, effects and their order, what is printed, written and stored, and the names and paths used from outside the repository: a published name, a script people run or copy by its path, a file another tool reads. Inside the repository an import, a path or a boundary can move when every caller and test that uses it moves in the same change. Behavior that looks wrong stays too: report it with its location and let the user decide. Everything else is yours to change, and nothing is kept because it is already there: internal names, files and folders, where a boundary sits, how state is held, and how tests are organized as long as they assert what they did.

Aim for the best structure this code can have, not the smallest diff. "Light", "just tidy" or "only this function" ask for less. Your own habit of small diffs does not shrink a refactor the user asked for. The project's written rules still apply.

## Find what makes change expensive

Read the target, its callers and its tests before editing. Read for what the code decides and what state it holds, more than for length or style:

- A decision tangled with the reads and writes around it, so it cannot be followed or tested alone.
- State written from several places.
- One rule written in several places, or two things that must be edited together and sit far apart.
- A concept the design is missing, which shows up as special cases, flags and parallel tables.
- Machinery that exists only to serve the structure: wrappers that forward, options nobody varies.

Let real changes rank what you find. `git log` shows which files change most and which small changes had to touch many places. Open two or three of those commits and see what their author had to know. Work the user says is coming counts the same way. A problem in code that changes often comes first. That ranking sets the order of the work; it is not a reason to leave part of what was asked for as it was.

When the problem sits above or beside what was named, such as a function that is awkward because of what its module asks of it, say so and go there when it is inside what the user asked you to change. When it is outside, such as another team's module or a folder they told you to leave alone, report it with the move you would make and leave it.

## Make the moves that remove something

Rank a move by what a reader no longer has to know afterwards. Prefer, in order: delete; merge what is one thing; give a hidden rule one named home; separate what changes for different reasons; add an abstraction only when callers that exist today pay for it. Do the layout work across the whole target as well, including the parts that needed no structural move. It is quick, and it is what the next reader meets first.

A deep move that looks as if it would change behavior usually has a form that does not. Text that must stay word for word can still be generated from the table it describes. A side effect can move to one writer while the output stays the same. Try the move against your comparison before ruling it out.

For a choice that shapes the rest (where a boundary goes, who owns a rule, how state is held), weigh two designs that differ in kind by replaying two or three real changes through each. Where would each change land?

Before calling it done, name the three changes most likely to come next (history and the code's purpose tell you) and walk each through the result. How many places does each touch, and how much does its author have to know? A change that still needs edits in several places, or a hunt through one long file, names your next move. Go again until those changes are cheap or the next move would change behavior. Given a time limit, use it: stopping early with valuable moves unmade is not finishing. Code that is already easy to change is a finding too: say what you checked and do the little that is worth doing.

## Keep behavior the same

Before the first edit, keep a copy of the starting code and build the fastest comparison you can between old and new at a boundary that will not move: the same inputs through the public functions and commands of both, with results, errors, output and effects compared. Use real inputs from the repository where it has them. Run it after every move, so it has to take seconds. Passing tests show only what the tests assert, so check once that the comparison reaches the code you are moving: break something on purpose and see it fail. Do that in the copy or revert it at once, and run comparisons against local stand-ins: nothing here writes to a real database, a live service or the user's uncommitted work.

When a move separates deciding from effects, compare the effects themselves, what is written and called and in what order, and keep conditional or lazy effects happening exactly when they did.

Before treating a name as internal, search the whole repository for it as text. What you cannot trace is public: keep it, or add the new form beside it.

The fast comparison is for the work in progress. Before reporting, run everything the project has once on the final code: the full test suite, the build, the type checker and linter, and the comparison across all its inputs.

Tests, builds and scripts are the project's code and can run anything. Run every one of them, the fast comparison included, without the credentials your shell inherited: in the agent's sandbox where it has one, otherwise with a cleared environment that keeps only what the command needs (`env -i` with `PATH`, `HOME` and the like), so no token, key, cloud or database setting reaches it. A check that cannot run without a credential waits for the user's yes; say which checks were left unrun.

## What needs the user

- A behavior change, including a fix to something that looks wrong.
- Which copy is right, when two places implement one rule and disagree.
- Removing or changing something callers outside the repository may use.
- Giving a project command a credential.
- Anything that leaves the machine: a push, a pull request, a deploy.

Everything else is yours to decide. Commit when the user or the project's rules allow it, and only files this work changed. Decide it, note why where a reader would wonder, and keep going. If the user is away, write the question down, take the choice that preserves the most, and continue.

## Whole codebases

Name each area's worst structural problem before editing. Do the hardest central piece yourself, so the shared conventions come from a real change, and land moves that cross areas before the work fans out. Helpers then work in parallel on areas that share no files, each in its own worktree or copy. Give each the specific problem to go after, the commit that shows the conventions, the files only it may write and the comparison to run. Every area ends with a stated outcome: reshaped, or read and left alone for a reason. With a time limit, land finished work as you go so a cut-off loses nothing, and spend what is left on the deepest problem still standing.

## Reporting

Lead with what is cheaper to change now: for each of the likely next changes you walked through, where it landed before and where it lands now, and say so when one still costs more than it should. Then how behavior was shown unchanged: what was compared, what was only read, and what remains unproven. Name any test you changed, removed or skipped, and what still checks the thing it checked. Then what looks wrong and was kept, with locations, and the valuable moves you did not make, with the reason. Plain words first; file names and commands under them.

A defect that needs fixing is `/engineer`. Getting the result reviewed and released is `/shipshape`. Each runs only when the user types it, so name the command; do not start it.

## Harness

Every AtlasSkills command is command-only: the Skill tool (Claude Code) cannot call one, so read its SKILL.md and follow it, in Codex too; their `/refactor` request is the explicit invocation.
