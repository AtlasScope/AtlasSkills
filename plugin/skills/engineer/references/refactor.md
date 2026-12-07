# Refactoring

Use this for "refactor this", "clean this module up without changing what it does", "untangle this", and to carry out a fix chosen from `restructure.md`. A refactor changes how code is built and leaves everything anyone can observe about it as it was. `restructure.md` finds where a refactor pays. This is how to do one so that "behavior unchanged" is shown and not assumed. For a whole codebase, or anything larger than one sitting, start from `refactor-codebase.md`, which organises the work and sends each unit back here.

These are instruments for a hard job, not steps every request walks through. Renaming a local needs a test run. Reshaping a module other code depends on needs most of what follows. Reach for the part that could change the outcome.

## The observable surface

Before the first edit, write down what counts as behavior here: everything code or people outside this code can see. With enough callers, every observable property is depended on by one of them (Hyrum's law), so the list is wider than the function signatures.

- Results, and errors: their types, codes and exact message text. Something may parse the text.
- Side effects: which writes, calls, events and log lines happen, how many and in what order.
- Stored and serialized shapes: column and key names, key order where a consumer reads text, file formats, whitespace in generated output.
- Exported names, argument order, defaults, and the path each is imported from.
- Order: iteration order, sort order, and the order of ties (a stable sort keeps tied items in input order; hand-written sorts often do something else).
- Numbers to the last digit. Rounding each item then adding differs from adding then rounding.
- Timing a caller can rely on: synchronous or not, lazy or eager, once or possibly twice.

Find the callers before calling anything internal. `scripts/structure.mjs` lists static dependents. It cannot see dynamic references, so search the whole repository, not the folder named, for the name as text: lookups by a built or configured string, reflection, dependency-injection registration, routes, templates, config files, serialized type names, callers in another language, published documentation. What cannot be traced is treated as public.

Something that looks wrong (a misspelled error, an odd tie order, two copies of a rule that disagree) is still behavior. Preserve it, report it with its anchor, and let the user decide. Correcting it is a behavior change and belongs in its own step with their yes.

## The oracle

An oracle is whatever will tell you behavior changed. Choose it before editing, and find out how much it can see.

- **Test adequacy.** Passing tests cover only what they assert. Check the suite on the code about to move with mutation testing: in a throwaway copy make one small deliberate fault at a time (flip a comparison, shift a boundary by one, drop a branch, swap two calls, alter a message, change a tie order) and run the tests. A fault that survives marks behavior nothing pins. Use the project's mutation tool when it has one; otherwise a handful by hand through `scripts/case.mjs`.
- **Characterization tests** for what survived: tests that record what the code does today, right or wrong, at the outermost boundary that will not move (`test-first.md`). They must pass on the old code before any structure changes.
- **Golden master** for wide output (reports, rendered text, generated files): capture the output for a broad set of inputs and compare it byte for byte afterwards. Fix the clock, randomness, locale and ordering first.
- **Differential testing.** Run old and new on the same inputs and compare everything on the surface list. `scripts/case.mjs` with the starting revision as baseline does this for commands; for a function, keep the old implementation importable until the end and compare over many generated inputs, including invalid ones.
- **Properties and metamorphic relations** where no expected answer is known: a relation between the outputs of related inputs (reordering input lines reorders the output and nothing else; encoding then decoding returns the original).
- **Contracts** for anything that can stand in for something else (a subclass, an interface implementation, a handler): it may not demand more of its caller, promise less, or break an invariant the original kept (behavioral subtyping).

The oracle is frozen while structure changes. Assertions about behavior are not edited, loosened, skipped or deleted to get green. A test tied to structure (it calls an internal helper or checks which function ran) is the one exception: rewrite it against the boundary in its own step, with the same inputs and expected values, and see it pass on the old code first.

## The target shape

`restructure.md` has the question that decides shape (should these change together?) and the order of preference: delete, merge, name, split, abstract last. These sharpen it.

- **Connascence.** Two pieces are connascent when changing one forces a change in the other. Weakest to strongest: name, type, meaning (a magic value both must interpret alike), position (argument order), algorithm (both must compute the same way), then the forms visible only at run time: execution order, timing, value, identity. Three moves: turn a strong form into a weaker one (positional arguments into named ones, a magic value into a named constant), reduce how many places share it, and bring what shares it closer together. Strong connascence inside one module is tolerable; across modules it is the thing to fix.
- **One secret per module.** A module hides one design decision. A decision known in two places is the refactor's target. Prefer deep modules: a lot done behind a small interface.
- **Dependency direction.** Depend toward what changes less often, with no cycles. Invert a dependency only at a boundary that really varies.
- **Functional core, imperative shell.** Decisions in pure functions; reading, writing and calling out at the edge. The core then needs no doubles to test.
- **Parse, don't validate.** Turn unchecked input into a checked type once, at the boundary, so the inside cannot hold an invalid value. Make illegal states unrepresentable: one tagged union over a set of booleans and nullable fields, with an exhaustiveness check so a new case fails to compile.
- **Temporal coupling.** Where callers must call things in an order, make the wrong order impossible: one call, or a value that only the earlier step can produce.
- **The wrong abstraction.** Duplication costs less than an abstraction that fits none of its callers. A shared function that has grown a flag per caller gets inlined back into them and re-extracted along what is truly common. Code that looks alike and changes for different reasons stays apart.

Stop at the smallest shape that removes the friction named. An interface with one implementation, a layer that only forwards and an option nobody asked for are surplus, however tidy.

## The path

- **Mikado method** when the change will not go in one step: try it directly, note what breaks, revert, and do those prerequisites first, leaves before trunk.
- **Preparatory refactoring.** Make the change easy, then make the easy change, as separate steps.
- **Parallel change** (expand, migrate, contract) for anything with callers you are not editing in the same step: add the new form beside the old, move callers over, remove the old form last. Removal waits for the user when callers live outside the repository.
- **Branch by abstraction** to swap an implementation in place; **strangler fig** to replace a subsystem a route at a time.
- **Enumerate with tools, not memory.** Change the signature and let the type checker list every break. Use the language server's rename, or a syntax-tree rewriter for a mechanical change across many files, then read a sample of the result. Text search covers what those miss.
- **Before deleting**, learn why it exists: `git log -S`, `scripts/history.mjs`, and the dynamic-reference search above. Unused by import is not unused.

## Steps

- One kind of change per step: a move, a rename, an extraction, an inlining. Never a structural change and a behavior change together. Every step ends green, and is a commit when commits are allowed.
- Keep a ledger as you go: the step, what it touched, the check that ran, the result. Read it before each step and before reporting. Long refactors go wrong when the agent loses track of what it already changed.
- On red, undo the step and take a smaller one. Do not patch forward.
- Stay inside what was asked. Something worth doing elsewhere gets one line under "noticed, not chased".

## The independent check

Before reporting, have a fresh reader look for a difference a caller could see: a subagent where there is one, otherwise your own reread from the diff alone. Give it the surface list and the full diff against the starting revision, not your reasoning, and tell it to skip style. Then run the whole oracle once more against the starting revision, not the previous step, since small differences add up.

## Reporting

Lead in plain words with what is easier to change now and how behavior was shown unchanged. Under it: the surface as stated; what the oracle covered, split into what was run and what was only read; faults that survived mutation and what was done about each; behavior kept on purpose that looks wrong, for the user to decide; and what remains unproved. A refactor claims that a named change is now cheaper. It does not claim fewer bugs.

Sources: Opdyke, *Refactoring Object-Oriented Frameworks* (PhD thesis, Illinois, 1992); Fowler, *Refactoring* (2nd ed., 2018); Feathers, *Working Effectively with Legacy Code* (2004); Liskov and Wing, "A Behavioral Notion of Subtyping" (TOPLAS, 1994); Page-Jones, *What Every Programmer Should Know About Object-Oriented Design* (1995), for connascence; Parnas, "On the Criteria to Be Used in Decomposing Systems into Modules" (CACM, 1972); Ousterhout, *A Philosophy of Software Design* (2nd ed., 2021); Bernhardt, "Boundaries" (2012); King, "Parse, Don't Validate" (2019); Metz, "The Wrong Abstraction" (2016); Ellnestam and Brolund, *The Mikado Method* (2014); Sato, "Parallel Change" (2014); Beck, *Tidy First?* (2023); Winters, Manshreck and Wright, *Software Engineering at Google* (2020), for Hyrum's law; Chen et al., "Metamorphic Testing" (HKUST-CS98-01, 1998); Bavota et al., "When Does a Refactoring Induce Bugs?" (SCAM, 2012); Gautam et al., "RefactorBench" (ICLR, 2025).
