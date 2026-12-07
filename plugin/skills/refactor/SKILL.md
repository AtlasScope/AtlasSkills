---
name: refactor
description: Use only when the user explicitly invokes /refactor or $refactor. Ordinary talk about refactoring or cleanup must not activate it. Reshapes code so real changes get cheaper while everything observable stays the same, from one function to a whole repository, in any language. It finds what makes change expensive, makes the few moves that matter, and shows what was and was not proven unchanged.
disable-model-invocation: true
argument-hint: "[plan|resume|prove] [what to reshape: a function, a file, a module, a pattern, or everything]"
metadata:
  short-description: Reshape code so change gets cheaper, behavior unchanged
  author: AtlasScope/atlasskills
---

# Refactor

The user types `/refactor` and what they want reshaped, in their own words. They may know the product far better than the code. They get code that is cheaper to change, evidence that it behaves as it did, and a plain account of both.

## What a good refactor is

A refactor is good when real changes get cheaper. A change that touched six files now touches one. A rule lives in one place under one name. Decisions can be read and tested apart from the reads and writes around them. A piece of state has one writer. A layer that only forwarded is gone. Judge every move by that, at any size. Lines moved and helpers created do not count: shorter functions around the same structure leave the next change as expensive as the last.

One thing is fixed: what code or people outside the target can observe. Results, errors and their text, effects and their order, stored and serialized shapes, anything exported to callers you cannot see. That includes behavior that looks wrong. Keep it, report it with its location and let the user decide, because fixing it is a different change. Everything else is free to move, and nothing is fixed because it is already there: internal names, files and folders, exports whose callers you have traced, where a boundary sits, and test helpers and test structure as long as what the tests assert is kept.

How deep to go comes from the request. `/refactor` asks for the best structure you can show behaves the same; "light", "just tidy" or "only this function" ask for less. Standing instructions about process (commits, reviews, where files go, what needs approval) still apply, and a general preference for small changes does not shrink a refactor the user asked for. Size the effort to the job: a rename needs a compile and a test run, and a boundary forty callers cross needs most of this page.

## What they asked for

`/refactor <target>` reshapes the target: a function, a file, a module, a pattern ("every place we build SQL by hand"), or everything. Make the decisions and keep going. `/refactor plan …` gives the diagnosis and the moves you would make, with what each buys and what would have to be pinned before it, and leaves the user's files as they are; words like look, report or don't change anything mean the same. Reading, running the checks and trying things in a throwaway copy are all part of a plan. `/refactor resume` picks up from the notes an earlier sitting left (`references/scale.md`). `/refactor prove …` judges whether a change someone already made (a branch, a pull request, a diff) kept behavior the same, and edits nothing (`references/evidence.md`). With no target, ask what to reshape and end the turn.

## Find the deep problems first

Read before editing: the target, its callers and the module that holds it. A function is often awkward because of what its module asks of it, and when the problem lives above or beside the target, the move may go there too. Say so, and keep fixed what callers outside that wider area observe. Read for what the code decides and what state it holds. For each decision: where is it made, what has to be read to make it, and what is done with the answer? For each piece of state: how many places write it? A decision tangled with the reads and writes around it, state with several writers, and one rule written in several places are where the depth is. A long function that reads top to bottom is not. Notice also what exists only to serve the structure (wrappers that forward, options nobody varies), and the special cases that point at a concept the design is missing.

Let history rank what you find. `scripts/measure.mjs` reads Git in one pass: the files that change most, the small edits that had to touch many folders, and the files in different folders that keep changing together. Open the worst few of those commits and see what their author had to know. For one file, `git log -p` on it is enough. Work the user says is coming counts the same way. A problem in code that changes often outranks a worse-looking one in code nobody edits.

Before the first edit, write down the findings that matter, ranked, each with its location. For one function that is a sentence. Problems that cross files go first in the list and first in the work, because whatever is left for a later pass is what gets cut.

## Choose moves by what they remove

Rank a move by what a reader no longer has to know afterwards: a rule now in one place, state with one writer, a concept or a layer deleted, a test that no longer needs a fixture, a decision that reads without its effects. A move that only gives a block of code a name, or carries the same mutable state out through a parameter object, removes nothing. Make those on the way, and do not take a result made of them for a refactor.

For a decision that shapes the rest (where a boundary goes, who owns a rule, how a state is represented), sketch two designs that differ in kind and compare both with the current structure by replaying two or three real changes through each: the scattered edits `measure.mjs` lists, or work the user named. Where would each change land? Prefer, in this order: delete; merge what is one thing; give a hidden rule one named home; split what changes for different reasons; add an abstraction, which has to pay for itself with callers that exist today. Code that looks alike and changes for different reasons stays apart. Take conventions from the parts of this codebase that are already easy to change.

Code that is already easy to change is a finding too. Say what you checked and the one or two small things worth doing.

## Keep behavior pinned

Passing tests show only what the tests assert, so before moving code find out what would notice if you broke it. In a scratch copy, plant a fault or two of the kind this move could cause and run the checks. Where nothing fails, pin the behavior first at a boundary that will not move: tests that record what the code does today, or a capture of what its commands print, exit with and write. `scripts/golden.mjs` takes that capture at the starting commit and compares later code against it.

Build the check the move needs; do not shrink the move to fit the checks you have. Comparing printed output proves an extraction and says little about a move that separates decisions from effects. For that, record the effects where they leave the code (subprocess calls, requests, queries, files written) with their arguments and order, on old and new, and compare the two records. When effects are conditional or lazy, gathering everything up front changes what runs. Pass the question in, as a function the decision calls, so each effect still happens exactly when and as often as it did.

An unbroken chain from the starting behavior to the final one is what makes a deep move safe, so a step changes code or its tests, never both. Code moves under tests that stay still. Tests are reshaped under code that stays still, then shown to pass on the old code and to fail on a planted fault. Tests tied to internals get pointed at the boundary first, as their own step. An expectation is not loosened, skipped, deleted or regenerated to get green.

Before treating a name as internal, search the whole repository for it as text: routes, configuration, templates, reflection, scripts, documentation, other languages. What you cannot trace is public. `references/evidence.md` lists, by kind of move, how a restructuring changes behavior while tests stay green. Read the entries for the moves you are making, and all of it before the final review.

## Move, then look again

Work on a branch of your own and commit each move there. Local commits are part of the job: they are how a step is undone and how a difference is traced to the move that caused it, and nothing leaves the machine. Where the user's or the repository's rules forbid committing, keep a patch per move instead. Make each move one thing, leave the checks green, and compare against the starting commit as well as the previous step, because small differences add up. Where callers cannot all move at once, add the new form beside the old, migrate, then remove the old. Finish what you open: a pattern migrated halfway leaves two ways to do one thing.

When the planned moves are in, reread the code that mattered most, whole, and ask whether its structure is different or only its functions are shorter. The first round clears enough that the best move is often visible only now. Go again where the structure has not changed. Stop when the next move you can name is cosmetic, or when you tried to build the check it needs and could not; name that move in the report with what blocked it. If the user gave a time or a budget, read the clock at the start and at each milestone. Leftover time goes to the deepest problem still standing, and stopping with most of it unused while ranked moves remain is a decision to explain at the top of the report.

Last, review the whole diff against the starting commit for one thing: a difference a caller could observe. A fresh reader given what is fixed and the diff, without your reasoning, finds more than you will. Use one where the harness has subagents and the user's rules allow it. Otherwise make it a separate pass of your own: for each move in the diff, read its entry in `references/evidence.md`, name the difference a caller could most plausibly observe, and say how you ruled it out.

## Helpers and larger jobs

A helper knows only what its brief gives it, and a summary of this page loses the parts that matter. So every brief starts by telling the helper to read this file and `references/evidence.md`, by their full paths, before touching code, and that it is a helper on one area: it hands no work on, and it brings questions back to you. Then the brief adds what only you know: the specific deep problem in its area; the conventions to follow and the commit that shows them; the files only it may write; the checks to run and their starting results; a clock time to stop at when there is a budget; and what to hand back, which is what changed, how it was shown unchanged, what looks wrong and was kept, and what it saw that crosses areas and did not take. Words of caution in a brief come back as reasons code was left alone, so spend the brief on what to go after.

For a whole codebase, or work that will outlast this context, read `references/scale.md` before the first edit. In short: settle the design before work fans out. Name each area's worst structural problem, do the hardest central piece yourself and take the shared conventions from that real change, and land the moves that cross areas first. Every area ends with a stated outcome, checked against an inventory taken from Git. Covering every area is one condition of being done. The others: the ranked moves and the opportunities helpers reported are landed, or dropped for a reason other than time, and the checks on the combined result match the start.

## What needs the user

- A behavior change, including a fix to something that looks wrong.
- Which copy is right, when two places implement one rule and disagree.
- Removing or changing something callers outside the repository may use. Add the new form beside the old and stop there.
- Anything that leaves the machine: a push, a pull request, a merge, a deploy.

Everything else is yours to decide. Decide it, note why where a reader would wonder, and keep going. If the user is away, write the question down, take the choice that preserves the most, and continue with work that does not depend on the answer.

## Instruments

Two Node scripts in `<skill-dir>/scripts/`, run from inside the repository being reshaped. `<skill-dir>` is the folder this SKILL.md was loaded from, never the project. Node 18 or later, nothing to install.

- `measure.mjs [path...]`: size and past changes by area, the files that change most, the edits that scattered across folders, and the files that change together. It reads Git and the tracked files, runs nothing from the project and writes nothing.
- `golden.mjs capture <cases.json> --rev <starting commit>`, then `golden.mjs check <cases.json>`: what commands print, exit with and write at the starting commit, compared with the code as it is now. It runs the project's own commands in throwaway copies. It is not a sandbox: give it only commands you have read, and nothing that reaches a shared or production service. `references/evidence.md` has the cases format.

They are two checks among many. The compiler, the type checker, the language server's rename, and the project's own test, mutation and API-comparison tools often prove more. Without Node, `git log --stat` gives what `measure.mjs` reads, and tests at the boundary do what `golden.mjs` does.

## Reporting

Lead with what is cheaper to change now, with a concrete before and after from this code. Then how behavior was shown unchanged: what was run, what was only read, and what remains unproven. Name every test you changed, removed or skipped, and what still checks the thing it checked. Then what looks wrong and was kept, with locations, for the user to decide, and the valuable moves you did not make, with the reason. Plain words first; anchors and commands under them. A refactor claims that named changes are now cheaper. It does not claim fewer bugs, and it gives no scores.

A defect that needs fixing is `/engineer`. Getting the result reviewed and released is `/shipshape`. Each runs only when the user types it, so name the command; do not start it.

## Harness

Every AtlasSkills command is command-only: the Skill tool (Claude Code) cannot call one, so read its SKILL.md and follow it, in Codex too; their `/refactor` request is the explicit invocation. Where the harness has no subagents, do the independent steps yourself, one after another, and say that one reader did all of it.
