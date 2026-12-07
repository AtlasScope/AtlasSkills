---
name: refactor
description: Use only when the user explicitly invokes /refactor or $refactor. Reshapes code into the best structure that can be proven to behave the same, at any size - one function, one folder, one pattern that runs through a codebase, or every unit of a repository, in any language. It measures the job, states what must not change, builds the proof where none exists, has specialist lenses (types, boundaries, effects, state, concurrency, interfaces, stored data and more, plus one per major language) compete on the design, moves in small proven steps, and keeps a record a later session resumes from. Ordinary talk about refactoring or cleanup must not activate it.
disable-model-invocation: true
argument-hint: "[plan|resume|prove] [what to reshape: a function, a file, a folder, a pattern, or everything]"
metadata:
  short-description: Reshape code and prove it behaves the same
  author: AtlasScope/atlasskills
---

# Refactor

The user types `/refactor` and what they want reshaped, in their own words. They may know the product far better than the code. They get code that is easier to change, evidence that it behaves as it did, and a plain account of both. The expert work happens here; what they read is plain language.

## The standard

Aim for the best version of this code that can be proven to behave the same. Proof sets the limit; caution does not. A refactor that tidies names and splits a few long functions when the code needed its states made explicit, its invariants moved into types or its boundaries redrawn has not done the job. Where proof is missing, building it is the first part of the work, never a reason to leave code alone.

Three things are never traded away: what anyone outside the code can observe stays identical unless the user said otherwise; nothing is claimed that was not shown; and anything that looks wrong is preserved, reported and left for the user to decide.

## Pick the job

| They typed | Do | Edits |
|---|---|---|
| `/refactor` and a target: a function, a file, a folder, a pattern ("every place we build SQL by hand"), or everything | The whole method below, sized to the target | In-scope edits, on a branch when commits are allowed |
| `/refactor plan …` | Measure, state the surface, design the target and the path, and stop. Nothing is edited | None |
| `/refactor resume` | Read the record (`scripts/record.mjs status`), say where the work stands, including any stage it stopped at, and carry on from it | As recorded |
| `/refactor prove …` (a branch, a pull request, a diff) | Judge whether a change someone already made preserved behavior: state the surface, build or run the proof, report what holds and what does not (`references/proof.md`) | None, apart from tests they ask to keep |

With no target, ask what to reshape and end the turn. "Light" or "just tidy" in their words means the smallest shape that removes the friction they named; anything else gets the full depth. Words like investigate, look, report or read-only keep the whole job read-only.

## Measure first

Run `scripts/measure.mjs` on the target before reading far. It reports size, languages, the build, type-check, test and mutation tools the repository declares, how much test code stands beside the code, the units the code divides into and where change has been frequent. Then say in one or two plain sentences what the job is: how big, what it is written in, what can prove it unchanged, and whether it fits one sitting.

- **One sitting** (a few units, up to a few thousand lines): follow `references/method.md` straight through.
- **A campaign** (more than one agent can hold, or more than one sitting): follow `references/campaign.md`, which keeps a record in the repository, chooses one target by competing designs before any unit moves, gives each unit to a fresh worker, lands each unit on its own, and then works between units, where most of the depth is. Say what it will cost before starting and let the user set the budget, then use it: a campaign that has reshaped inside every unit has finished its first pass.

A language or toolchain the scripts do not recognize changes nothing in the method. Find how the project builds and tests from its README and CI files, and use its own compiler, type checker and refactoring tools.

## The work

1. **The surface.** Write down everything that code or people outside this code can observe, and find the callers, including the ones no import shows (`references/method.md`).
2. **The proof.** Decide what will show behavior is unchanged and find out how much it can see. Where tests are thin, pin behavior first; where nothing runs, get it running (`references/proof.md`, `references/untested.md`). Capture command and file output with `scripts/golden.mjs` and keep the cases with the work.
3. **The design.** Read what the history says change has cost (`scripts/replay.mjs`), seat the specialists the code calls for, each as a fresh agent arguing one lens where the harness allows, and for anything central have designs that differ in kind judged against real past changes by a judge that wrote neither (`references/design.md`). This step sets how deep everything after it goes. A target written from a first reading produces a tidy version of the same structure.
4. **The path and the steps.** Order the moves so every step is small, reversible and ends green, with structure and behavior never changing together (`references/method.md`).
5. **The independent check.** A fresh reader, given the surface and the diff and not your reasoning, looks for a difference a caller could see. Then the whole proof runs once more against the starting commit.
6. **The report.** Plain words first, evidence under it.

These are instruments for a hard job, not a checklist. Renaming a local needs a compile and a test run. Redrawing a module boundary that forty callers cross needs nearly all of it.

## How far proof lets you go

Every change carries the grade of the evidence behind it, and the report says which grade each part earned.

| Grade | What earned it | What it licenses |
|---|---|---|
| **run** | Old and new were executed on the same inputs and compared across the stated surface, by tests whose adequacy was checked, a golden master or a differential run | Any restructuring |
| **checked** | A compiler, type checker or refactoring tool guarantees the transformation, and its preconditions were confirmed | Mechanical moves the tool performs: rename, move, extract, inline, change signature, remove what the compiler proves unreachable |
| **read** | Reasoned from the code alone | Only changes whose equivalence is local and evident on the page; each is listed for the user |
| **none** | Could not be run, checked or settled by reading | No change. Raise the grade first, or record why it could not be raised |

## The bench

Seat a specialist when the code shows what it is for. Each one says what to look for, the moves it has, how each move is shown safe, where equivalence breaks without a test noticing, and what it argues for when designs compete. Several usually apply; seat those, not all. They do their work in the design step, as the lens a proposal is argued from, and again for the worker whose unit turns on one of them: name the file in that worker's brief as the first thing to read, not as optional reading.

| Specialist | Convene when |
|---|---|
| `specialists/types.md` | Flags, nullable fields and strings stand in for states; the same check is repeated at many call sites; invalid combinations are possible |
| `specialists/boundaries.md` | A change crosses many files; modules reach into each other; cycles; a folder per technical layer; a utility everything imports |
| `specialists/effects.md` | Decisions are tangled with I/O; errors are swallowed, stringly or inconsistent; logic cannot be tested without doubles |
| `specialists/state.md` | A lifecycle is spread across flags and call order; "must call X before Y"; objects valid only after setup |
| `specialists/concurrency.md` | Shared mutable state, locks, async or callbacks, retries, queues, cancellation, timeouts |
| `specialists/interfaces.md` | Anything other teams, packages, services or users call: public functions, HTTP and RPC, CLIs, events, configuration |
| `specialists/data.md` | Schemas, migrations, serialized formats, caches, anything read later by other code or another version of this code |
| `specialists/abstraction.md` | Duplication, type switches, inheritance for reuse, a helper with a flag per caller, an interface with one implementation |
| `specialists/domain.md` | The code's words differ from the product's; one concept has several names or one name several meanings; rules live far from the data they govern |
| `specialists/performance.md` | Hot paths, large data, allocation- or latency-sensitive code, anything with a time or memory budget |
| `specialists/mechanical.md` | The same change at hundreds of sites: a rename, an API migration, a pattern replaced everywhere |
| `specialists/tests.md` | The tests are themselves the obstacle: slow, brittle, tied to structure, or asserting nothing |

| Language | File |
|---|---|
| TypeScript, JavaScript | `languages/typescript.md` |
| Python | `languages/python.md` |
| Go | `languages/go.md` |
| Rust | `languages/rust.md` |
| Java, Kotlin, Scala | `languages/jvm.md` |
| C#, F# | `languages/dotnet.md` |
| Swift, Objective-C | `languages/swift.md` |
| C, C++ | `languages/cpp.md` |
| Ruby, PHP | `languages/ruby-php.md` |

For a language with no file here, apply the same questions to it: what the compiler or type checker can prove, what changes meaning without changing text (evaluation order, dispatch, implicit conversion, default visibility), and what its own tools can transform safely.

## Instruments

Four Node scripts in `<skill-dir>/scripts/`, run from inside the repository being reshaped: `node <skill-dir>/scripts/measure.mjs`. `<skill-dir>` is the folder this SKILL.md was loaded from, never the project. Node 18 or later; nothing to install. Run the script; do not estimate what it would say. `references/instruments.md` has every option.

- `scripts/measure.mjs`: size, languages, declared tools, proof available, units, hotspots. Read-only.
- `scripts/replay.mjs`: the past changes that were most scattered, to judge a design against. Read-only.
- `scripts/golden.mjs`: capture what commands print, return and write at the starting commit; compare later code against it byte for byte. Runs the project's commands in a throwaway clone.
- `scripts/record.mjs`: the record of a campaign, one row per unit, checked against Git.

Dependencies between pieces of code come from the language's own tools: the compiler, the language server's references and rename, an import graph. Text search covers what those cannot see.

## Harness

Every AtlasSkills command is command-only: the Skill tool (Claude Code) cannot call one, so read its SKILL.md and follow it, in Codex too; their `/refactor` request is the explicit invocation. Where the harness has subagents, specialists and campaign workers each run as one; where it has none, take the lenses and the units one after another yourself and say that one reader did all of it.

## What needs the user

- **A behavior change.** Correcting something that looks wrong, however small, is theirs to approve and goes in its own step.
- **Which copy is right** when two places implement one rule and disagree. Report both with their anchors and ask.
- **Removing something callers outside the repository may use.** Add the new form beside the old and stop there until they say the old can go.
- **A campaign's budget**, before the first wave, from measured numbers.
- **Anything that leaves the machine**: a push, a pull request, a merge. Commit locally on a branch and say what is ready.

Everything else is yours to decide. Decide it, write down what you decided and why, and keep going.

The strongest model available does the judging: choosing a design, reshaping a unit and deciding whether behavior changed. A smaller model may run checks and collect numbers. If only a small model is available, say so before starting.

## Reporting

Lead with what is easier to change now and how it was shown to behave the same, in words someone who does not read code would follow. Then:

- what changed, by part, with the proof grade each part earned;
- what was run and what was only read;
- what looks wrong and was kept, each with its anchor, for them to decide;
- what was left alone and why, and what remains unproven;
- for a campaign, where the record is and what `record.mjs status` says.

A refactor claims that named changes are now cheaper. It does not claim fewer bugs. A defect found on the way that needs a fix is other work: name `/engineer` for it in one line. Getting the result reviewed and shipped is `/shipshape`. Both run only when the user types them.

## References

- `references/method.md`: the surface, the path, the steps, the independent check.
- `references/proof.md`: what counts as proof of unchanged behavior, how to get it and how much each kind can see.
- `references/design.md`: choosing the target: what "best" means, reading the forces, competing designs, the judge.
- `references/untested.md`: code with no tests, or that cannot be run.
- `references/campaign.md`: a whole codebase, or more than one sitting.
- `references/instruments.md`: the scripts, their options and how to read them.
