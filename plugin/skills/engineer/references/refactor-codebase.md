# Refactoring a whole codebase

Use this when the user asks for all of it, or for more than one sitting can hold: many folders, tens or hundreds of thousands of lines. Size changes how the work is organised. It does not change the standard: every unit gets what `refactor.md` gives a single module. Quality at this scale comes from three things: units small enough to hold in one context, a written record so nothing depends on memory, and a target written down once so sixty folders come out alike.

`restructure.md` picks the few places where restructuring pays. This is for when the answer is "everywhere".

## What "entire" means

Every unit is examined and ends with a written verdict: reshaped, left as it is with the reason, or deferred with what blocks it. Nothing is skipped silently. By default, code that is already clear and matches the target is recorded as reviewed and left alone, because every change carries risk. Say this at the start. If the user wants every unit reshaped to the target regardless, do that.

## Before anything moves

- **Baseline.** On a clean checkout, build and run every check the project has. Record the commands, how long they take, what already fails and what is flaky (`scripts/repeat.mjs`). A campaign does not start on red: failures are fixed or set aside with the user's yes, and listed.
- **A lock on the whole system.** Unit tests miss differences between units. Where the system can be run, capture what it produces from the outside (command output, responses to recorded requests, generated files, rendered pages) as a golden master through `scripts/case.mjs`, with the starting revision as the baseline for the whole campaign.
- **The map.** Use `scripts/survey.mjs` and `scripts/structure.mjs`, then read. Write down: the units; what each exposes and who uses it, inside the repository and outside; the dependency graph between units and its cycles; where history shows change is costly; what is generated, vendored or dead and so out of scope. A unit is the smallest folder, package or module with a job you can name and an interface, small enough for one agent to read whole. Split anything larger.
- **The target.** One short document of the rules every unit will meet: layout, naming, where effects live, how errors travel, which way dependencies point, what is public. Take the rules from the best parts of this codebase, not from outside taste, and include one worked before-and-after from it. Pilot the target on three unlike units, revise it, then agree it with the user. If the user cannot be reached, pilot it anyway and log the target as a decision made without them. A target that changes mid-campaign sends finished units back.

## The record

Keep the campaign in files in the repository, where the project keeps working documents or where the user says: the map, the target, a decisions log, and a table with one row per unit (state, branch, how behavior was shown unchanged, what was found and not fixed, date). Every worker reads the target and its own row before starting and hands back its finished row; the coordinator puts it in the table. The record is the memory. A session can end at any point and the next one resumes from it, so it is updated before and after each unit, never in a batch at the end.

Two things decide whether the next session can use it. If the place is one Git ignores, the record exists only in this checkout: say so in the first report, because a fresh clone or a second machine will not have it. And the evidence has to outlive the session: the inputs and commands behind each golden master go next to the record, not in a temporary folder, so a later wave can run them again.

## Order

1. **Inside units, interfaces frozen.** Pin behavior and reshape internals. Units do not affect each other in this pass, so independent ones run side by side. Skip any unit the map says will be merged or dissolved.
2. **Between units.** Interface changes and boundary moves the map called for, one at a time, each by parallel change (`refactor.md`) starting with what the most units depend on. These touch many units and do not run side by side.
3. **Sweep.** Remove the old forms left by step 2, then check every reshaped unit against the target once more, since the target was applied by many hands.

Files many units share (root exports, configuration, lock files, the record's table) have one owner: the coordinator.

## Workers

The session that holds the map coordinates. It sequences, reviews what comes back, runs the system checks and keeps the record. It does not reshape units itself, so its context stays on the whole.

- **One fresh agent per unit**, where the harness has subagents, each in its own branch or worktree. Its brief: the target, its row, the unit's interface and dependents, the paths it may touch, `refactor.md` as the method, and what to hand back (the diff, the evidence, the finished row, anything noticed outside its paths). Without subagents the structure is the same: one unit per session, the record carrying everything between them.
- **The strongest model does the judging.** Choosing the target, reshaping a unit and deciding whether behavior changed are judgment at every step. Use the most capable model available for all three. A smaller model may run checks, collect numbers or apply a rename that a tool has already listed. It never decides shape and never judges equivalence. If only a small model is available, say so before starting and let the user decide.
- **The reviewer of a unit is not its author**, and sees the target and the diff, not the author's reasoning.

## Each unit lands on its own

One unit is one change that builds and passes alone and can merge alone. The codebase is shippable after every merge, and the campaign can stop anywhere without leaving a half-finished state. Start each unit from current main. Do not grow one long branch: it drifts from everyone else's work and cannot be reviewed. Where other people are changing a unit, it goes last or by agreement.

## After each wave

- Run every check and the whole-system lock against the starting revision, not against the previous wave. Small differences add up.
- Audit a random sample of finished units with a fresh reviewer, against the target and for any difference a caller could see. One failure is a unit to redo. More than one means the brief or the target is wrong: stop, fix it, and recheck the units already done under it, because a flaw in the brief repeats in every unit it reached.
- Rerun the survey and retrace one or two real past changes. Cycles should fall and the same change should touch fewer places.
- Tell the user in plain words: units done, left and deferred; what the system checks showed; what needs their decision; time and usage so far, and what remains.

## Sizing it honestly

Before the first wave, say how many units and waves there are, what will be shown by running and what only by reading, and what cannot be verified at all (no tests, no way to run it). Give time and usage from the three pilot units, multiplied out, not from a guess. A few hundred thousand lines is days to weeks of agent time. The user decides whether to run all of it, the costly half, or a few units at a time.

Done means: every unit has a verdict in the record; every check and the whole-system lock match the starting revision; an audited sample of reshaped units meets the target; the deferred list gives a reason for each; and the survey shows change got cheaper.

Sources: Winters, Manshreck and Wright, *Software Engineering at Google* (2020), chapter 22, on large-scale changes split into independently landed pieces; Sato, "Parallel Change" (2014); Fowler, "Strangler Fig Application" (2004, revised 2024); Gautam et al., "RefactorBench" (ICLR, 2025), on agents losing track of their own earlier steps; Tornhill, *Your Code as a Crime Scene* (2nd ed., 2024).
