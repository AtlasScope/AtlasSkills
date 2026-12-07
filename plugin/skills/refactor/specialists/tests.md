# Tests: when the oracle is the obstacle

Tests are the instrument that proves a refactor. When they are bound to the structure being changed, they fail on every move and prove nothing; when they assert little, they pass on every move and prove nothing. This lens repairs the instrument. Its governing rule: a test and the code it checks never change in the same step, because then nothing is checking either.

## Look for

- **Tests bound to structure**: doubles for classes the code owns, assertions on which internal methods were called and in what order, tests of private functions, snapshots of internal objects.
- **Tests that cannot fail**: no assertion; assertions only on what a double was told to return; a `try` that swallows the failure; an async test that is never awaited; mutants that survive (`proof.md`).
- **Flaky tests**: dependent on time, order, shared state, the network or scheduling.
- **Slow suites**, usually because logic can only be reached through I/O.
- **Shared fixtures** that every test reads and some mutate; setup far from the assertion that depends on it.
- **Logic in tests**: loops and conditions that need tests of their own.
- **Doubles that have drifted** from the thing they stand in for.
- **Disabled and skipped tests**, and what they covered.

## Refactoring tests, with production code held still

The proof that a test refactor lost nothing is mutation analysis, before and after, on the code those tests cover. The set of mutants killed must not shrink. In addition, see each rewritten test fail once: break the code it protects and watch it go red.

- **Assert outcomes, not interactions.** Check the returned value, the stored state, the message that left the system. Keep interaction assertions only at true outbound boundaries.
- **Real collaborators or fakes in place of mocks of owned code.** A fake earns trust by passing the same contract tests as the real implementation.
- **Test through the public surface.** Tests of privates are retired once the public-level tests kill the same mutants.
- **Fresh, minimal fixture per test**, built by a test-data builder that states only what the test cares about.
- **Table-driven and parameterized tests** for repeated shapes. Count the cases before and after.
- **Properties in place of long example lists**, where a relation holds for all inputs.
- **Hermetic and fast.** No network; clock, randomness and locale controlled; logic tested without I/O once `effects.md` has separated it.
- **Fix flakiness at its cause.** Run the test many times, in random order and alone, to find which dependency it has. Retrying a flaky test hides a real race half the time.
- **Small reviewed snapshots.** A snapshot of a large object is a golden master nobody reads; narrow it to what matters.

## When structure-bound tests block a code refactor

1. Add behavior-level tests at a boundary that will not move: characterization tests or a golden master (`scripts/golden.mjs`).
2. Show by mutation that the new tests kill what the old ones killed.
3. Refactor the code against the new tests, with the old ones untouched and expected to break where they assert structure.
4. Retire or rewrite each old test, and list every one in the report with what replaced it.

Deleting a test needs the same evidence as deleting code: what it covered, and what covers that now.

## Where the suite gets weaker unnoticed

- **Tests that stopped running.** A renamed or moved file no longer matches the runner's discovery pattern. Compare the number of tests executed, skipped and passed before and after; every difference is explained.
- **Regenerated snapshots.** Updating a snapshot after a structural change edits the oracle. In a refactor a differing snapshot is a finding to investigate, never a file to refresh.
- **Loosened assertions.** Exact equality turned into "contains", a specific error into any error, a value into a type.
- **A dropped case** during parameterization, or a table row whose expected value was copied from the output.
- **Fakes that forgive.** A fake accepts what the real service rejects.
- **Changed setup.** A shared helper edited for one test alters what twenty others exercise.
- **Vacuous passes.** A promise not awaited, an assertion inside a callback that never runs, a loop over an empty list.
- **Timeouts raised** until the test passes.

## When designs compete

Argue for the design that can be tested at stable boundaries with no doubles for its own parts; difficulty in testing a design is evidence about the design. Bring the mutation results and the count of doubles. Concede that some end-to-end tests are irreplaceable, and keep the few that guard how the parts are wired.

Sources: Meszaros, *xUnit Test Patterns* (2007); van Deursen et al., "Refactoring Test Code" (XP, 2001); Freeman and Pryce, *Growing Object-Oriented Software, Guided by Tests* (2009); Khorikov, *Unit Testing: Principles, Practices, and Patterns* (2020); Luo et al., "An Empirical Analysis of Flaky Tests" (FSE, 2014); Beck, *Test-Driven Development: By Example* (2002).
