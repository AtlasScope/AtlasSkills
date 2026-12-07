# The method

A refactor changes how code is built and leaves everything observable about it as it was. This file is the spine every refactor follows, whatever its size: state the surface, secure the proof (`proof.md`), choose the design (`design.md`), plan the path, move in steps, check independently, report. A campaign (`campaign.md`) runs this once per unit.

## The observable surface

Before the first edit, write down what counts as behavior here: everything code or people outside this code can see. With enough callers, every observable property is depended on by one of them (Hyrum's law), so the list is wider than the signatures. Equivalence is always relative to this list; a refactor with no stated surface has nothing to be equal to.

- **Results and failures.** Return values; error types, codes and exact message text (something may parse it); which condition is checked first when two could fail; partial results before a failure.
- **Effects.** Which writes, calls, events and log lines happen, how many times and in what order; what is left behind when the operation fails midway; idempotence under retry.
- **Stored and serialized shapes.** Column and key names, key order where a consumer reads text, number and date formats, encodings, trailing newlines and whitespace in generated output, file names and modes.
- **Names and signatures.** Exported names, the path each is imported from, argument order, defaults, optionality, overloads, what is sync and what is async, what a subclass may override.
- **Order.** Iteration order, sort order and the order of ties; a stable sort keeps tied items in input order, and hand-written sorts often do something else.
- **Numbers to the last digit.** Integer width and overflow, rounding mode, rounding each item then adding against adding then rounding, floating-point association.
- **Time and laziness.** Eager or lazy, once or possibly twice, before or after a side effect, blocking or not; timeouts, retries and their backoff.
- **Resources.** What is opened, held and released and when; memory and time within an order of magnitude where a caller has a budget (`specialists/performance.md`).
- **Identity and equality.** Whether callers get the same object or a copy, whether they may mutate it, and what equality and hashing mean for values that are stored in sets or used as keys.

Find the callers before calling anything internal. The language's own tools list static references. They cannot see dynamic ones, so search the whole repository, not the folder named, for each name as text: lookups by a built or configured string, reflection, dependency-injection registration, routes, templates, ORM mappings, configuration, serialized type names, test fixtures, callers in another language, shell scripts, CI files, published documentation. What cannot be traced is public.

Something that looks wrong (a misspelled error, an odd tie order, two copies of a rule that disagree) is still behavior. Preserve it, record it with its anchor, and let the user decide. Correcting it is a behavior change and belongs in its own step with their yes. Bugs that callers compensate for are load-bearing; fixing one silently breaks the compensation.

## The path

The design says where the code is going. The path is the order of moves that gets there with the system working after each one.

- **Mikado method** when the change will not go in one step: attempt it, note what breaks, revert, and take those prerequisites first, leaves before trunk. The graph of prerequisites is the plan; write it down.
- **Preparatory refactoring.** Make the change easy, then make the easy change, as separate steps with separate evidence.
- **Parallel change** (expand, migrate, contract) for anything with callers you are not editing in the same step: add the new form beside the old, move callers over, remove the old form last. The contract step waits for the user when callers live outside the repository.
- **Branch by abstraction** to swap an implementation in place behind a seam while both stay releasable; **strangler fig** to replace a subsystem one route or one caller at a time, with the old path as the fallback until it carries nothing.
- **Narrow before you move.** Reduce what a thing touches (parameters in, results out, no ambient state) while it is still in place and still covered. A pure function moves safely; a tangled one drags its dependencies along.
- **Enumerate with tools, not memory.** Change a signature and let the type checker list every break. Use the language server's rename, or a syntax-tree rewriter for a mechanical change across many files (`specialists/mechanical.md`), then read a sample of the result. Text search covers what those miss.
- **Before deleting**, learn why it exists: `git log -S`, blame, the issue it closed, and the dynamic-reference search above. Unused by import is not unused.

Order moves so the riskiest assumption is tested first and cheaply. If the whole design depends on two modules being separable, prove that with a throwaway spike before reshaping anything else, and discard the spike.

## Steps

- **One kind of change per step**: a move, a rename, an extraction, an inlining, a signature change. Never a structural change and a behavior change together, and never two structural kinds whose failures could be confused. Every step ends green and is a commit when commits are allowed.
- **Keep a ledger**: the step, what it touched, the check that ran, the result. Read it before each step and before reporting. Long refactors fail when the agent loses track of what it already changed, and the ledger is what stops that.
- **On red, undo the step and take a smaller one.** Do not patch forward: a fix made while red is a behavior change with no baseline.
- **Run the narrow proof after each step and the whole proof at each milestone**, always against the starting commit and not the previous step. Small differences add up.
- **Stay inside what was asked.** Something worth doing elsewhere gets one line under "noticed, not chased".
- **Finish what you open.** A half-migrated pattern is worse than either end: two ways to do one thing, and the next reader cannot tell which is intended. If a migration cannot complete, say exactly where it stopped and what remains.

## The independent check

Before reporting, have a fresh reader look for a difference a caller could see: a subagent where there is one, otherwise your own reread from the diff alone. Give it the surface list and the full diff against the starting commit, not your reasoning, and tell it to skip style. Ask it specifically for: a changed order of evaluation or effects, a changed exception type or timing, a condition that became more or less strict, an export removed or renamed, a default changed, a value now shared that was copied, and anything deleted that a dynamic reference could still reach. Then run the whole proof once more against the starting commit.

Compare the exported surface mechanically where the language allows it: the list of public names and signatures before and after (an API-extractor report, `go doc`, `cargo public-api`, a declaration-file diff, a reflection dump). A name that disappeared with no entry in the ledger is a finding.

## Reporting

Lead in plain words with what is easier to change now and how behavior was shown unchanged. Under it: the surface as stated; each part of the change with its proof grade; what the proof covered, split into what was run and what was only read; mutations that survived and what was done about each; behavior kept on purpose that looks wrong, for the user to decide; what was left alone and why; and what remains unproven. A refactor claims that a named change is now cheaper. It does not claim fewer bugs.

Sources: Opdyke, *Refactoring Object-Oriented Frameworks* (PhD thesis, Illinois, 1992), for refactorings as transformations with preconditions; Fowler, *Refactoring* (2nd ed., 2018); Feathers, *Working Effectively with Legacy Code* (2004); Ellnestam and Brolund, *The Mikado Method* (2014); Sato, "Parallel Change" (2014); Fowler, "Branch by Abstraction" (2014) and "Strangler Fig Application" (2004, revised 2024); Beck, *Tidy First?* (2023); Winters, Manshreck and Wright, *Software Engineering at Google* (2020), for Hyrum's law; Bavota et al., "When Does a Refactoring Induce Bugs?" (SCAM, 2012); Gautam et al., "RefactorBench" (ICLR, 2025), on agents losing track of their own earlier steps.
