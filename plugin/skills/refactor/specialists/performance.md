# Performance: cost is behavior when someone has a budget

A caller with a timeout, a memory limit or a bill observes how much work the code does. For those callers, complexity class, allocation, and the number of queries and network calls are on the surface. This lens has two jobs: keep a structural refactor from regressing them, and, when speed is the purpose, change the structure without changing a single result.

It does not optimize uninvited. Most code is not hot, and clarity wins there.

## Look for

- **Where the time actually goes**, from a profile, never from reading: a sampling profiler (perf, pprof, async-profiler, py-spy, Instruments, dotnet-trace) and its flame graph; a heap profile for memory.
- **Work inside loops**: a query, a network call or a file read per item (N+1); allocation per iteration; a regex compiled each pass; a lookup in a list where a set was meant.
- **Accidental quadratics**: membership tests on arrays, repeated concatenation, removal from the front of an array, sorting inside a loop.
- **Large copies** and materialized collections where a stream would do, and the reverse.
- **Blocking work on an event loop or UI thread**; lock contention.
- **Unbounded caches** and buffers.

## What structural refactors regress

Know these before making the moves other lenses propose:

- a loop replaced by chained map and filter makes several passes and intermediate collections;
- immutable updates copy what in-place updates did not;
- one query split into several by a new boundary, or a join replaced by lazy loads, becomes N+1;
- eager turned lazy re-evaluates per use and holds resources longer; lazy turned eager holds everything in memory;
- a new layer adds dynamic dispatch, boxing, interface conversion or an allocation per call, and can defeat inlining on a hot path;
- value objects and wrappers allocate where primitives did not;
- a memo or a hoisted computation removed as "redundant";
- a changed container: a map for an array, a linked structure for a contiguous one;
- defensive copies, exceptions used for flow, reflection, and async machinery added to a synchronous path.

## Measuring, so the number means something

- **Baseline before touching anything**, on a workload that resembles real use, in a recorded environment.
- **Use a harness that handles warm-up and noise**: JMH, BenchmarkDotNet, Criterion, Go's `testing.B` with benchstat, pyperf, hyperfine for whole commands. Compare distributions (median and tail), with enough runs for a significance test. One timing against one timing is an anecdote.
- **Prefer deterministic proxies where they exist.** Counts are stable where times are not: queries per request, network calls, allocations per operation, bytes copied, instructions executed. Assert them in a test. A query-count assertion is the cheapest strong guard against N+1 from restructuring.
- **Check the growth, not one size.** Measure at `n`, `10n` and `100n` and confirm the curve has the shape it had.
- **Measure peak memory**, not only time.
- **Layout, environment and link order can move results by a few percent on their own.** Treat small differences as noise unless they survive randomization.

## Moves when speed is the purpose

Each is a restructuring with its own equivalence risk, and each needs a differential run old against new, including ties, empty input and the largest sizes.

- **Hoist** what does not vary out of the loop.
- **Batch**: N lookups into one. Preserve order, duplicates and the behavior for a missing item.
- **Choose the container for the access pattern.**
- **Stream instead of materializing**, or the reverse, deliberately.
- **Replace the algorithm.** The old one stays as the reference in the differential test.
- **Cache or memoize.** This adds staleness, invalidation and memory. It is a behavior change in waiting and needs the user.
- **Parallelize** (`concurrency.md`).
- **Lay data out for the access path**: contiguous, fewer indirections.

## Where behavior changes unnoticed

- **Floating point.** A sum reduced in another order, or vectorized, differs in the last bits.
- **Ordering.** An unstable sort where a stable one stood; iteration over a hash container replacing an array.
- **Early exit.** A short-circuit that skips side effects the full loop performed.
- **Laziness.** Errors raised later or never; a resource held until the stream is drained.
- **Batching.** One failure now fails the batch; the transaction covers more; a size limit downstream is hit.
- **Caches.** A stale value served; an object shared and mutated by one caller.
- **Overflow** on a fast path that dropped a check or a wider type.
- **Peak memory** reaching a limit that only production has.
- **Rate limits** hit by work that used to be spread out.

## When designs compete

Hold a veto over any design that adds a layer, a copy or a suspension to a path the profile shows hot, until a measurement clears it. Elsewhere, defer: take the clearer design and measure after. Bring numbers with their spread, or no claim at all.

Sources: Knuth, "Structured Programming with go to Statements" (ACM Computing Surveys, 1974); Georges, Buytaert and Eeckhout, "Statistically Rigorous Java Performance Evaluation" (OOPSLA, 2007); Mytkowicz et al., "Producing Wrong Data Without Doing Anything Obviously Wrong!" (ASPLOS, 2009); Gregg, *Systems Performance* (2nd ed., 2020); Bentley, *Programming Pearls* (2nd ed., 1999).
