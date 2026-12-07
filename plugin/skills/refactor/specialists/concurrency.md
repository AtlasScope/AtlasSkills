# Concurrency: what may interleave

A sequential test runs one interleaving. Concurrent code has as many behaviors as it has schedules, and a refactor that adds one suspension point adds schedules that never existed. This lens treats the set of possible interleavings as part of the surface. Its default is strict: lock structure, atomic regions and suspension points stay exactly as they are unless changing them is the purpose of the work, and then the user approves it as a change that can alter behavior.

## Look for

- Shared mutable state with no stated owner.
- Check-then-act: a read, a decision and a write that are not one atomic region. This applies to single-threaded async code too: an `await` between the read and the write lets another task in.
- More than one lock, with no written order of acquisition.
- Fire-and-forget tasks, promises nobody awaits, goroutines and threads with no owner and no way to stop.
- Sleeps and polling used to wait for another task.
- Missing timeouts and cancellation; retries of operations that are not idempotent.
- Unbounded queues and unbounded fan-out.
- Context that travels implicitly: thread-locals, async-locals, the transaction, the request, the UI thread.
- Blocking calls on an event loop; synchronous waits on async work.

## Write this down before touching anything

For each piece of shared state: the invariant that must hold; who may write it; what confines it (a lock, a thread, an actor, a task, immutability); the regions that must be atomic; and the ordering guarantees callers rely on (first in first out, at most once, happens-before between a write and a read). If the code does not make these clear, recovering them is the first deliverable.

## Moves, and what shows each is safe

- **Confine.** Give the state one owner (an actor, a single task, one thread) and have everyone else send messages. Ordering becomes the order of the mailbox; state that ordering.
- **Share immutable snapshots** instead of mutable objects; replace in-place update with copy and swap.
- **Merge critical sections** freely; merging keeps every atomicity the code had. **Splitting one is never a refactoring** unless the invariant analysis shows the halves are independent.
- **Move pure computation out from under a lock** only when its inputs are copied under the lock and nothing rechecks them later.
- **Raise the primitive**: a concurrent map, an atomic, a channel, a task group in place of hand-rolled locking. Each has its own fairness, blocking, ordering and memory-visibility rules; compare them with what the lock gave, including what it gave by accident.
- **Callbacks to async/await, threads to tasks.** Keep the same suspension points and the same sequencing. A loop of awaits rewritten as a parallel gather changes order, concurrency level and failure behavior (first failure against all results) and is a behavior change.
- **Structured concurrency.** Bind child tasks to the scope that started them, so failure and cancellation propagate. This changes when abandoned work stops, which callers may observe.
- **Make deadlines and cancellation explicit parameters** where they travelled implicitly.

## Where behavior changes unnoticed

- **New suspension points.** Every `await`, yield, lock release or callback inserted into a region that was atomic.
- **Lock order.** A changed order of acquisition is a deadlock that appears under load.
- **Lost visibility.** Removing a lock that also happened to publish a write safely to other threads (a happens-before edge) leaves a data race, even where the lock looked redundant.
- **Thread affinity and implicit context.** Work moved to another executor loses the UI thread, the transaction, the request context, the security principal, the thread-local.
- **Scheduling.** A callback that ran synchronously and now runs on the next tick; code after it sees a different state.
- **Error paths.** An exception that escapes while a lock is held; a rejected promise nobody awaits; a failed child that no longer cancels its siblings.
- **Backpressure.** A buffer size, a pool size or a semaphore count changed, moving where work blocks and how much runs at once against a downstream system.
- **Fairness, starvation and leaks.** Tasks that never finish because nothing cancels them now.
- **Parallel arithmetic.** Sums reduced in a different order differ in floating point.

## Evidence

Passing sequential tests say nothing here. Use what the platform has: a race detector (Go's `-race`, ThreadSanitizer, jcstress on the JVM); a deterministic scheduler that explores interleavings (loom or Shuttle for Rust, Coyote for .NET); stress runs with randomized scheduling and injected delays at the suspension points; linearizability checking of recorded histories against a sequential model; and, for a protocol where a wrong interleaving loses data, a model of the design checked exhaustively (TLA+). Report honestly: most concurrency refactors reach `read` plus tool evidence for the schedules explored, and the report says which schedules those were.

## When designs compete

Argue for the design with the least shared mutable state and the fewest places where interleaving matters, and against any design that adds a suspension point to a region the invariants need atomic. Concede speed: a coarser lock that is obviously correct beats a finer one argued correct, until a measurement says otherwise (`performance.md`).

Sources: Lamport, "Time, Clocks, and the Ordering of Events in a Distributed System" (CACM, 1978); Herlihy and Wing, "Linearizability: A Correctness Condition for Concurrent Objects" (TOPLAS, 1990); Lu et al., "Learning from Mistakes: A Comprehensive Study on Real World Concurrency Bug Characteristics" (ASPLOS, 2008); Musuvathi et al., "Finding and Reproducing Heisenbugs in Concurrent Programs" (OSDI, 2008); Goetz et al., *Java Concurrency in Practice* (2006); Smith, "Notes on Structured Concurrency, or: Go Statement Considered Harmful" (2018).
