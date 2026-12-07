# A campaign: a whole codebase, or more than one sitting

Use this when the user asks for all of it, or when the measurement shows more than one agent can hold: many folders, tens of thousands to millions of lines. Size changes how the work is organized. It does not change the standard: every unit gets the full method (`method.md`), the full depth (`design.md`) and its own proof (`proof.md`). Quality at scale comes from four things: units small enough to hold in one context, a record so nothing depends on memory, one written target so sixty folders come out alike, and each unit landing on its own so the work can stop anywhere.

## What "entire" means

Every unit is examined and ends with a verdict in the record: reshaped, left as it is with the reason, deferred with what blocks it, or out of scope with why. Nothing is skipped silently, and `scripts/record.mjs check` is what says so. Code that already meets the target is recorded as left; that is a finding, not a gap. Code that cannot yet be proven is not "left": its proof is built first (`untested.md`), and only what still cannot be proven after that is left, by file, with what would unlock it.

## Before anything moves

- **Measure.** `scripts/measure.mjs` gives size, languages, declared tools, units and hotspots. Read its limits.
- **Baseline.** On a clean checkout, build and run every check the project has. Record the commands, how long they take, what already fails and what is flaky (run the suite several times; a test that fails once in five is recorded as flaky with its name). A campaign does not start on red: failures are fixed or set aside with the user's yes, and listed. Get everything running that can be made to run before deciding what is unverifiable; skipped browser or database tests are the first thing to fix, because the code they cover is otherwise off limits.
- **A lock on the whole system.** Unit tests miss differences between units. Capture what the system produces from the outside (command output, responses to recorded requests, generated files, rendered pages) with `scripts/golden.mjs`, the starting commit as the baseline for the whole campaign, and the cases file kept in the record folder.
- **The record.** `scripts/record.mjs init <folder>` lists every tracked code and test file at the starting commit and divides them into units. Put the folder where the project keeps working documents, or where the user says. If Git ignores that folder the script says so; pass that on, because a second machine or a fresh clone will not have the record.
- **The map.** For each unit: what it exposes and who uses it, inside the repository and outside; what it depends on; where history shows change is costly (`scripts/replay.mjs`); what is generated, vendored or dead. Dependencies come from the language's own tools. Write the map into the record folder. In a very large repository map in two levels: areas first, then units within one area at a time, so no single agent has to hold all of it.
- **The target.** One document of the rules every unit will meet, with one worked before-and-after. It decides how deep the whole campaign goes, so it is not written from a first reading. Choose it by the method in `design.md`:
  - Run `scripts/replay.mjs` on the hotspots and read the worst three or four changes. They are what a design is judged against.
  - For the central units, get at least two designs that differ in kind. Where the harness has subagents, each comes from a fresh agent whose brief is the code, the replayed changes and one or two specialist files to read first (`effects.md` against `boundaries.md`, `types.md` against `state.md`: whichever the code calls for). A third fresh agent, given the proposals without their reasoning, scores them by replay and names the one to build.
  - Say in the target what moves between units as well as inside them: which rule lives in several units and where it will live, which interface is wider than what it hides, which boundary a replayed change kept crossing. That list is pass 2.
  - Pilot it on three unlike units, revise it, then agree it with the user. If the user cannot be reached, pilot it anyway and log the target with `record.mjs decide` as a decision made without them.
  - Settle it in the record: `record.mjs stage <folder> target --state done --how "<the designs that competed, the replay scores, the pilot units>"`.

  A target that changes mid-campaign sends finished units back. Time spent here is the cheapest in the campaign: a shallow target is applied by every worker.
- **The budget.** From the three pilot units, multiplied out: units, waves, time and usage, what will be proven by running and what cannot be. A few hundred thousand lines is days to weeks of agent time. The user decides whether to run all of it, the costliest half, or a few units at a time.

## Order

Work the most valuable units first so that stopping at any point leaves the best possible state: hotspots, units many others depend on, and units the user named. Within that:

1. **Inside units, interfaces frozen.** Pin behavior and reshape internals to the target. Units do not affect each other in this pass, so independent ones run side by side. Skip any unit the map says will be merged or dissolved in pass 2.
2. **Between units.** Interface changes, boundary moves, shared concepts given one home, duplicated rules merged across units. One at a time, each by parallel change, starting with what the most units depend on. These touch many units and do not run side by side.
3. **Sweep.** Remove the old forms pass 2 left behind, then check every reshaped unit against the target once more, because the target was applied by many hands.

Passes 2 and 3 are where a codebase becomes one design instead of sixty tidy folders. Pass 1 freezes interfaces on purpose, so that units can run side by side; left there, every export, file name and boundary the codebase started with is still in place. An export that only this repository's own code and tests import is not the surface: pin the behavior from outside, move the seam, and update those imports in a commit that changes nothing else.

The record holds passes 2 and 3 as stages (`between`, `sweep`), next to the target. Each ends `done`, with what was done, or `stopped`, with why and where it stands (`record.mjs stage`). `record.mjs check` stays open until all three are settled, so a campaign that ends after pass 1 says so in the record and at the top of its report, in those words.

## Workers

The session that holds the map coordinates. It sequences, reviews what comes back, runs the system checks and owns the record. It does not reshape units itself, so its context stays on the whole.

- **One fresh agent per unit**, where the harness has subagents, each in its own branch or worktree cut from current main. Its brief: the target; its unit from `record.mjs show`; the unit's interface and dependents from the map; the paths it may touch; `method.md`, `proof.md` and the specialists and language file the unit calls for; and what to hand back: the commits, the cases it captured, the evidence, per-file verdicts, and anything found outside its paths. Without subagents the structure is the same: one unit per session, the record carrying everything between them.
- **The strongest model does the judging.** Choosing the target, reshaping a unit and deciding whether behavior changed are judgment at every step. Use the most capable model available for all three. A smaller model may run checks, collect numbers or apply a rename a tool has already listed. It never decides shape and never judges equivalence.
- **Every unit is reviewed by an agent that did not write it**, which sees the target, the surface and the diff, not the author's reasoning, and looks for a difference a caller could see and for departures from the target. A sample is not enough: a flaw in one unit says nothing about the next.
- **The coordinator writes the record.** Workers hand back their row; the coordinator enters it with `record.mjs set` (state, proof grade, how it was shown, what was found and kept, per-file reasons, and the commit that landed on main, which after a squash or a rebase is not the worker's own). Files many units share (root exports, configuration, lock files, the record) have one owner: the coordinator.

## Landing

One unit is one change that builds and passes alone and can merge alone. The codebase is shippable after every merge.

- Land through the project's own process: a branch and a pull request per unit (or per small group of related units), sized for the review the project requires, run through its CI. Nothing is pushed or merged without the user's go; ask once for the campaign and say what that go covers.
- Start each unit from current main, not from another unit's branch. Do not grow one long branch: it drifts from everyone else's work and cannot be reviewed.
- Where other people are changing a unit, it goes last or by agreement, and its branch is kept short-lived. Rebase or merge main into a unit's branch before landing and rerun its proof on the result; a clean merge is not proof of unchanged behavior.
- A unit whose proof fails after merging main is redone from the merged state, not patched.

## After each wave

- Run every check and the whole-system lock against the starting commit, not against the previous wave.
- `scripts/record.mjs status`: what is undecided, where the record and Git disagree, which files belong to no unit (new folders: give each to its unit with `set --adopt`), which files in reshaped units did not change and have no reason. Clear each line or record why it stands.
- If review found a flaw that came from the brief or the target, stop, fix the brief, and recheck every unit already done under it. A flaw in the brief repeats in every unit it reached.
- Take two or three of the scattered past changes `scripts/replay.mjs` listed and replay each against the code as it now stands: would it land in fewer places? That, with cycles removed and interfaces narrowed, is the measure of progress. Lines changed is not.
- Tell the user in plain words: units done, left and deferred; what the system checks showed; what was found and kept for their decision; time and usage so far against the budget; what remains.
- Check the clock against the budget (`date`; a worker's own time limit is not the campaign's). Then start the next wave. Every unit having a verdict ends pass 1, not the campaign: with budget left, the next wave is the units set aside as too large or not reached, then pass 2, then pass 3. A campaign ends when the stages are done or the budget is spent. Ending with a large part of the budget unspent is a decision: record it with the reason.

## Resuming

A new session starts from `scripts/record.mjs status`, the target, the map and the decisions log, then reruns the baseline and the whole-system lock on current main before taking the next unit. Anything the record claims that Git contradicts is settled first.

Done means: `record.mjs check` passes with the three stages done, not stopped; every check and the whole-system lock match the starting commit; every reshaped unit was reviewed against the target by an agent that did not write it; passes 2 and 3 are finished or the record says exactly where they stopped; and replayed changes land in fewer places than before.

Sources: Winters, Manshreck and Wright, *Software Engineering at Google* (2020), chapter 22, on large-scale changes split into independently landed pieces; Sato, "Parallel Change" (2014); Fowler, "Strangler Fig Application" (2004, revised 2024); Gautam et al., "RefactorBench" (ICLR, 2025), on agents losing track of their own earlier steps; Tornhill, *Your Code as a Crime Scene* (2nd ed., 2024).
