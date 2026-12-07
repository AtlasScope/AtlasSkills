# Proof of unchanged behavior

A refactor claims observational equivalence: for every context that can observe the code through its stated surface, old and new are indistinguishable. Equivalence in general is undecidable, so every proof here is partial. The work is to know how partial, close the gaps that matter, and report the rest. Tests passing is the weakest evidence on this page: it shows only that the things somebody thought to assert still hold.

## Grades

- **run**: old and new executed on the same inputs and compared across the surface, by an oracle whose adequacy was itself checked (below).
- **checked**: a tool guarantees the transformation: a compiler-verified rename, a type checker accepting a signature change at every use, a refactoring engine whose preconditions hold.
- **read**: argued from the code. Legitimate only when the argument is local (it fits in the lines changed) and every premise is visible.
- **none**: nothing above was possible. Nothing changes until the grade is raised (`untested.md`).

Record the grade per step. A unit's grade is its weakest step.

## How much can the oracle see?

Before trusting a suite, measure it on the code about to move.

**Mutation analysis.** Make one small deliberate fault at a time in a throwaway copy and run the tests. A fault that survives marks behavior nothing pins. The premise is the coupling effect: a suite that detects simple faults detects most compound ones. Use the project's tool when it has one (Stryker, PIT, mutmut, cargo-mutants, go-mutesting, Infection, Mull), restricted to the files in play; otherwise apply a handful by hand, choosing operators that match the surface:

- relational and boundary: `<` to `<=`, off-by-one on a bound, an inclusive range made exclusive;
- logical: a conjunct dropped, a condition negated, a short-circuit operand swapped;
- arithmetic and rounding: operator replaced, rounding mode changed, integer division for float;
- statement: a call deleted, two effects swapped, an early return removed, a loop made to run once;
- value: a default changed, a constant altered, an empty collection for null, a message string edited;
- order: a stable sort made unstable, a tie-break reversed, iteration over a map in another order;
- error path: an exception type widened, a catch that now swallows, a cleanup skipped.

Some survivors are equivalent mutants (no input can tell them apart); say so and move on. The rest are gaps, and each is closed before the code around it moves.

**Coverage** shows what was executed, not what was checked. Use it only to find code no test reaches at all.

## Pinning behavior

**Characterization tests** record what the code does today, right or wrong, at the outermost boundary that will not move. Write them against the old code, see them pass, and only then change structure. Derive inputs from the branches: one per path through each condition, each boundary on both sides, each error. Name them for what they pin, not for what is correct.

**Golden master** (approval testing) for wide output: reports, rendered text, generated files, serialized payloads, CLI sessions. Capture the output for a broad set of inputs at the starting commit and compare afterwards byte for byte. `scripts/golden.mjs` does this for anything a command can produce and keeps the cases beside the work so a later session can rerun them. Before trusting a capture, compare the starting commit against itself: a difference there is nondeterminism to pin first.

**Pin the nondeterminism, do not scrub it away when it can be fixed at the source.** The clock (inject or freeze it), random numbers (seed), locale and time zone, hash and map iteration order, concurrency and scheduling, file-system ordering, network, environment variables, temp paths, floating-point modes. Scrubbing a timestamp from output is acceptable; scrubbing a number that the refactor could change is not.

## Comparing old and new directly

**Differential testing.** Keep the old implementation callable (a copy under a private name, or the starting commit in a second checkout) and feed both the same inputs, comparing everything on the surface list, including which error is raised. Generate inputs rather than hand-pick them: random with shrinking, the type's edge values, a corpus recorded from real use, and inputs steered toward uncovered branches. Include invalid input; error paths are where refactors drift. Remove the old copy only at the end.

**Properties and metamorphic relations** where no expected answer is known, each a relation that must hold between runs:

- round trip: `decode(encode(x)) = x`; parse then print then parse is stable;
- idempotence: applying twice equals applying once;
- invariance: permuting input lines permutes output lines and changes nothing else; adding an irrelevant field changes nothing;
- commutation: filtering then mapping equals mapping then filtering where the design says so;
- monotonicity: more input never yields less output; a stricter filter never returns a superset;
- conservation: totals before and after agree; nothing is lost or duplicated across a batch split;
- model agreement: a simple reference model (often the old code) and the implementation agree after any sequence of operations (stateful property testing).

**Contracts** for anything that can stand in for something else (a subclass, an interface implementation, a handler, a plugin): it may not demand more of its caller, promise less, weaken an invariant, or raise where the original did not (behavioral subtyping). Run the supertype's tests against every subtype.

## What tools can guarantee, and where they stop

A refactoring is a program transformation with preconditions. Automated rename, move, extract, inline and change-signature are behavior-preserving only when those hold, and tools check some of them, not all. They do not see:

- reflection, string-built names, serialization by field name, dependency injection by name or convention;
- overload and implicit-conversion resolution that changes when a signature or a name changes;
- a rename that begins to shadow, or stops shadowing, a name in an enclosing scope or a subclass;
- evaluation order: extracting an argument into a local moves when it is evaluated relative to its neighbors;
- extracting code that reads a variable later mutated, or closing over a loop variable;
- dynamic dispatch: moving a method changes which override runs;
- code generated from, or generating, the thing renamed.

A green type check after a signature change proves every static use was updated. It proves nothing about uses the checker cannot see, so pair it with the text search in `method.md`.

## Where behavior changes while tests stay green

Read every diff for these. Each has produced refactors that passed their suite and broke production.

- **Evaluation order and short-circuit**: `a() && b()` rewritten so `b` runs first or always; arguments reordered around a call with side effects.
- **Exceptions**: a different type, a different message, raised earlier or later, raised instead of returned; a `finally` or cleanup that no longer runs on one path.
- **Laziness**: a generator, stream or query materialized, or the reverse; an iterator consumed twice.
- **Aliasing**: a value now shared that used to be copied; a default argument or cached object mutated by one caller and seen by the next.
- **Arithmetic**: integer overflow width, signed and unsigned comparison, float association (`(a+b)+c` against `a+(b+c)`), rounding moved across a sum, division truncating toward zero against floor.
- **Text**: locale-dependent case mapping and collation, Unicode normalization, byte length against character length, line endings, a trailing newline.
- **Time**: local against UTC, daylight-saving transitions, month arithmetic at month end, clock read once against twice.
- **Equality and hashing**: reference against structural equality; a field added to a value that is used as a key.
- **Ordering**: reliance on insertion order, on an unstable sort, on the order a directory or a query returns.
- **Null, empty and missing**: three different things collapsed into one, or one split into three.
- **Visibility and initialization**: a field initialized in a different order, a static initializer that now runs later, a constructor that no longer runs a side effect.
- **Resources**: a file, lock, transaction or connection held longer or released sooner.

## Concurrency and performance

Sequential tests cannot show that concurrent behavior is preserved. Where the surface includes behavior under interleaving, state the invariant and the atomic regions, keep lock order and granularity unless changing them is the point, and test with a race detector, a stress harness, or a deterministic scheduler that explores interleavings (`specialists/concurrency.md`). Where a caller has a time or memory budget, complexity class and allocation behavior are on the surface: measure before and after with a benchmark that controls noise, and compare distributions, not single runs (`specialists/performance.md`).

## What to write down

Per step: what was changed, the grade, the command that ran and its result. Per unit: the cases file, the mutation results and what was done about survivors, what was only read and why it could not be run. The report separates these plainly. "All tests pass" is never the whole sentence; say which tests, whether they could have failed, and what they did not reach.

Sources: DeMillo, Lipton and Sayward, "Hints on Test Data Selection" (IEEE Computer, 1978), for mutation analysis and the coupling effect; Jia and Harman, "An Analysis and Survey of the Development of Mutation Testing" (IEEE TSE, 2011); Feathers, *Working Effectively with Legacy Code* (2004), for characterization tests; McKeeman, "Differential Testing for Software" (Digital Technical Journal, 1998); Claessen and Hughes, "QuickCheck" (ICFP, 2000); Chen et al., "Metamorphic Testing" (HKUST-CS98-01, 1998); Liskov and Wing, "A Behavioral Notion of Subtyping" (TOPLAS, 1994); Opdyke (1992) and Schäfer and de Moor, "Specifying and Implementing Refactorings" (OOPSLA, 2010), for preconditions and where tools miss them; Soares et al., "Automated Behavioral Testing of Refactoring Engines" (IEEE TSE, 2013).
