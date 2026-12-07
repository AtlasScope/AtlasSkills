# Effects and errors: decide in one place, act in another

Code that decides and code that acts have different proof. A decision that takes values and returns values can be tested exhaustively and compared old against new by generated input. An action (a write, a send, a read of the clock) can only be observed. This lens separates the two so that most of the logic lands on the side that is cheap to prove, and gives errors one consistent way to travel.

## Look for

- Rules computed inside handlers, jobs or callbacks, between a read and a write.
- Hidden inputs: the clock, random numbers, environment variables, globals, singletons, thread-locals, the current user, the current directory.
- Hidden outputs: logging, metrics, caches, mutation of arguments, writes to shared state.
- Tests that need many doubles to reach one `if`.
- Errors that are caught, logged and dropped; one function that both throws and returns `null`; error codes nobody checks; exceptions used to steer ordinary flow; messages built from strings and matched by callers.
- Retries, timeouts and transactions opened in scattered places, with no single statement of the policy.
- Functions that both answer a question and change something.

## Moves, and what shows each is safe

- **Gather, decide, act.** Read everything needed; pass it as plain values to a function that returns a decision (a value describing what to do); carry out the decision. Proof: record the trace of effects at the boundary (each call, its arguments, their order) for a wide set of inputs before and after, and compare. That trace is the golden master here.
- **Hidden input to parameter.** Pass the clock, the random source and configuration in. Tool-performed signature change, then `run`. Watch how many times the old code read the clock: once and reused, or once per use.
- **Separate query from command.** A function that returns a value and also mutates becomes two. Callers that relied on both in one call are found by the compiler when the return type changes.
- **One error policy per boundary.** Inside, errors are typed values or one exception family; at the edge, they are translated once to what the caller expects. Preserve exactly which error arises, its text where a caller can see it, and whether effects before it had already happened.
- **Policies to the edge.** Retries, timeouts, transactions and resource release in one wrapper (`with`, `defer`, `using`, try-with-resources, RAII) instead of in each path. This changes how many attempts occur, when a resource is released and what a transaction covers; each is on the surface.
- **Dependency rejection.** Where a function took a service only to fetch a value, pass the value.

Swallowed errors are behavior. A refactor keeps them swallowed, lists each with its anchor, and leaves the correction to the user.

## Where behavior changes unnoticed

- **Partial failure.** Old: write A, compute (may fail), write B. New: compute, then write A and B. When the computation fails, A is no longer written. Tests of the success path stay green. Enumerate the failure points and state, for each, which effects have already happened; that list must be the same before and after.
- **Order and count of effects.** Batching, deduplicating or reordering writes, sends and log lines.
- **Laziness.** A returned description of work, a generator or a deferred task fails later and somewhere else than the eager code did, and may never run at all.
- **Transaction scope.** A read moved outside the transaction sees different data under concurrency.
- **Clock and random reads.** One read where there were two, or two where there was one.
- **Error identity.** A wrapped exception changes type, message, cause chain and stack; callers that match on any of them notice. A `Result` that replaces a throw changes every caller that relied on unwinding.
- **Cleanup timing.** A resource released at scope exit that used to be released earlier, or the reverse; a lock held across a call it did not cover before.
- **Short-circuits.** `a() || b()` computed up front runs `b` when it did not before.

## When designs compete

Argue for the design in which the largest share of the rules is reachable by a test with no doubles, and effects are fewest and outermost. Bring the count of effectful functions before and after, and the number of doubles the tests need. Concede where the work is almost all coordination of effects: there is little to extract, and an added layer of effect descriptions costs more than it proves.

Sources: Bernhardt, "Boundaries" (2012), for the functional core and imperative shell; Meyer, *Object-Oriented Software Construction* (1988), for command-query separation; Hughes, "Why Functional Programming Matters" (The Computer Journal, 1989); Seemann, "Dependency Rejection" (2017); Wlaschin, "Railway Oriented Programming" (2014); Duffy, "The Error Model" (2016).
