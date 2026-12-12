---
name: refactor
description: Use only when the user explicitly invokes /refactor or $refactor. Ordinary talk about refactoring or cleanup must not activate it. Reshapes code so real changes get cheaper while everything observable stays the same, from one function to a whole repository, in any language. It finds what makes change expensive, makes the moves that remove it, and says what was and was not shown unchanged.
disable-model-invocation: true
argument-hint: "[plan] [everything or a specific target]"
metadata:
  short-description: Reshape code so change gets cheaper, behavior unchanged
  author: AtlasScope/atlasskills
---

# Refactor

The user types `/refactor` (in Codex, `$refactor`) and what they want reshaped, in their own words. They may know the product far better than the code. They get code that is cheaper to change, behaving as it did, and a plain account of both. `/refactor plan …`, or words like just look, report or don't change anything, asks for the diagnosis and the moves you would make, with nothing edited. With no target, ask what to reshape and end the turn.

`/refactor everything` asks you to do the work across this repository. Start with the broadest useful cuts you can verify. For a longer run, the user can enable persistent mode if their app supports it. The command itself does not turn that on. Respect explicit limits on scope, time and cost.

## The standard

A good refactor makes the next correct change easier for someone arriving without this conversation. Start with a change people actually make. What could a capable maintainer reasonably forget, misunderstand or have to rediscover? Find the place where the code makes them carry that knowledge. Change the code so they no longer have to.

Keep the knowledge that belongs to the problem visible. Remove the work created by the implementation. Someone changing a price should understand which customers qualify. They should not have to know a second eligibility list lives in the export.

One thing is fixed: what callers and users of the target can observe. Results, errors and their text, effects and their order, what is printed, written and stored, and the names and paths used from outside the repository: a published name, a script people run or copy by its path, a file another tool reads. Inside the repository an import, a path or a boundary can move when every caller and test that uses it moves in the same change. Behavior that looks wrong stays too: report it with its location and let the user decide. Everything else is yours to change, and nothing is kept because it is already there: internal names, files and folders, where a boundary sits, how state is held, and how tests are organized as long as they assert what they did.

Follow the project's rules and the user's scope. Preserve unrelated edits and never overwrite concurrent work. Respect narrow requests. A large request gives you room to remove a deep cause wherever it lives. Leave working code alone when you cannot identify a real improvement.

## Find what makes change expensive

Read the target, its callers and its tests before editing. Read for what the code decides and what state it holds, more than for length or style:

- A decision tangled with the reads and writes around it, so it cannot be followed or tested alone.
- State written from several places.
- One rule written in several places, or two things that must be edited together and sit far apart.
- A concept the design is missing, which shows up as special cases, flags and parallel tables.
- Machinery that exists only to serve the structure: wrappers that forward, options nobody varies.

Use history, current callers and the user's upcoming work to pick a representative change. Trace it from the terms the user would search for to the last affected result. Look for unrelated places that always change together, an order someone must remember, and edits that look complete while leaving a second path wrong. A past fix that missed one caller is particularly useful evidence. Scale the investigation to the request.

## Make the next change cheaper

Prefer removing a step or deriving a result from the decision that already owns it. Delete obsolete paths after tracing their consumers. Give the remaining decisions names people can find. When the problem is understanding one long function, a better name or an explicit sequence may be all it takes.

For example, if the screen and export must offer the same fields, make both read the same field definitions. If the export promises a stable historical format, give that promise its own visible home. Forcing both through one configurable helper can make every future change harder. Check why two things agree before joining them.

When a design choice is hard to reverse, try a second likely change that pulls in a different direction. Would making a shared rule easy to edit make a legitimate exception harder to express? Prefer the design that keeps both changes local and their consequences visible.

Try the original change again from a new maintainer's starting point. For consequential choices, make the edit in a disposable copy and exercise the affected paths. Can someone find the right place, change the decision once and tell if they missed something? Count the independent decisions they must coordinate, including any new conventions, helpers or configuration. If the burden merely moved, simplify again or drop that part of the refactor.

A smaller diff, fewer lines or more files touched cannot establish this on their own. For repository-wide work or a request for subtraction, account separately for executable code, repeated data, tests and moves. Explain growth by what it buys.

## Keep behavior the same

Before editing an area, preserve its starting state and build the fastest comparison you can between old and new at a boundary that will not move: the same inputs through the public functions and commands of both, with results, errors, output and effects compared. Use real inputs from the repository where it has them. Keep it fast enough to run after each meaningful change. Passing tests show only what the tests assert, so check once that the comparison reaches the code you are moving: break something on purpose and see it fail. Do that in the copy or revert it at once, and run comparisons against local stand-ins: nothing here writes to a real database, a live service or the user's uncommitted work.

When a move separates deciding from effects, compare the effects themselves, what is written and called and in what order, and keep conditional or lazy effects happening exactly when they did.

Before treating a name as internal, search the whole repository for it as text. Check dynamic discovery, configuration, published examples and external entry points. A missing import alone proves little. What you cannot trace is public: keep it, or add the new form beside it.

If the baseline already fails, isolate the failure and compare both versions under the same conditions. Never weaken checks or claim equivalence you could not establish. If you cannot verify a risky cut, keep the original path and pursue independent work. Before reporting, run everything the project has once on the final code: the full test suite, the build, the type checker and linter, and the comparison across all its inputs.

Tests, builds and scripts are the project's code and can run anything. Run every one of them, the fast comparison included, without the credentials your shell inherited: use an isolated environment with only the settings the check needs. Account for project files that automatically load secrets, home-directory credentials and live service defaults. If you cannot isolate a check, leave it unrun and explain the gap. A check that cannot run without a credential waits for the user's yes; say which checks were left unrun.

## What needs the user

- A behavior change, including a fix to something that looks wrong.
- Which copy is right, when two places implement one rule and disagree.
- Removing or changing something callers outside the repository may use.
- Giving a project command a credential.
- Anything that leaves the machine: a push, a pull request, a deploy.

Everything else is yours to decide. Commit when the user or the project's rules allow it, and only files this work changed. Decide it, note why where a reader would wonder, and keep going. If the user is away, write the question down, take the choice that preserves the most, and continue.

## Whole codebases

Take responsibility for finding the work. Start from how people use the software. For a service, follow a request through to storage and downstream consumers. For a library, start with examples and public entry points. For a tool, follow a command through to its output. In a monorepo, look across packages for costs each package pays separately. Where history is sparse, use callers, tests, fixtures and repeated setup to find them.

Look for the largest removable obligations first. A retired workflow can leave an entire chain of flags, adapters, jobs, tests and dependencies. A rule copied across clients can require every feature author to know how each client works. A pipeline can repeatedly rebuild the same result because no stage owns it. Trace the whole chain, including registrations, generated inputs, build files and operational consumers. Change generators at their source. Preserve uncertain external contracts. If a chain can go, remove the machinery it alone required.

Explain the first costly change and why your chosen cut will help, then carry it through all affected callers and verify it. Keep independent changes separable. After each substantial cut, look again from both ends. What did this make unnecessary upstream? Which downstream workarounds can now disappear? Check whether another part of the product pays the same cost for the same reason. A successful first example is a starting point.

Periodically step back from the current area. Compare what remains there with the strongest opportunity elsewhere. Move on when another change would save more work. If a decision needs the user, preserve the disputed behavior and continue independent work. Use helpers only when available, allowed and useful.

For long runs, preserve the starting revision and the user's edits. Save verified work in focused local commits where allowed. Use the host's existing continuity mechanism to retain the last verified state, remaining high-value leads and checks still owed. On resumption inspect the actual diff and any intervening changes before continuing. Report meaningful results as they land. Use focused checks while working and reserve broad checks for integration.

Finish when the strongest remaining candidates across the scope have a concrete reason to stay, or when you reach a real limit. Revisit the changes that led you here. If a maintainer still has to coordinate an avoidable second edit or remember a hidden step, follow that lead. Never manufacture churn to fill a time budget.

## Reporting

For a whole repository, distinguish the cumulative result from progress since any earlier checkpoint. Show the most telling before and after in plain language. What can the next person safely forget? Where do they start now? Be specific about what you tried, what you only inferred and what still takes too much work. Keep the explanation proportional to the change.

Say how you checked behavior and where the evidence ends. Identify tests changed, removed or skipped and what protects those cases. Flag suspicious behavior you preserved with locations and any valuable work left undone. Put technical detail below the outcome.

A defect that needs fixing is `/engineer`. Getting the result reviewed and released is `/shipshape`. Each runs only when the user types it, so name the command and do not start it.

## Harness

Every AtlasSkills command is command-only: the Skill tool (Claude Code) cannot call one, so read its SKILL.md and follow it, in Codex too; their `/refactor` request is the explicit invocation.
