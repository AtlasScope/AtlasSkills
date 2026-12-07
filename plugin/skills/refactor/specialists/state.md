# State: lifecycles made explicit

Most code with a lifecycle holds a state machine nobody drew: the states are combinations of flags, the transitions are scattered assignments, and the rules about order live in comments and in callers' habits. This lens recovers the machine, writes it down, and gives it one home.

## Look for

- A status held as several booleans, nullable timestamps or a string compared in many files.
- Guards at the top of methods: `if (!this.ready) throw`, `if (closed) return`.
- Temporal coupling: "call `init` before `start`", objects that are valid only after a second call, two-phase construction.
- The same flag set or cleared in more than two places.
- Handlers that test several flags to work out what situation they are in.
- Counters and timers that change what an event means: attempts, backoff, expiry, grace periods.
- Combinations the code defends against that nothing can produce, and combinations it can produce that nothing handles.

## Recover the machine first

Build the transition table from the code as it is, before proposing anything:

| From | Event | Guard | To | Effects |
|---|---|---|---|---|

States are the reachable combinations of the fields, not their product. For every pair of state and event with no row, find what the code does today: ignores it, throws, or corrupts something. That answer is behavior and goes in the table. The finished table is the characterization of this code, and usually the most useful thing the user has seen about it.

## Moves, and what shows each is safe

- **Flags to one explicit state**, each case carrying only the data that exists in it (`types.md`).
- **One transition function**: `(state, event) → (state, effects)`, pure, with effects carried out by the caller (`effects.md`). Proof: stateful property testing with the old implementation as the model. Generate random sequences of events, run both, compare every observable after every step, and shrink failures to the shortest sequence. For a small machine, run every sequence up to a fixed length instead of sampling.
- **Complete construction.** Replace two-phase initialization with a constructor or factory that returns an object already valid. Callers that used the half-built object between the phases are found by the compiler once the intermediate type is gone.
- **Order enforced by shape.** Each stage returns the object for the next stage, so the wrong order has no method to call.
- **Table, switch or one type per state**, chosen by which axis grows. New events favor a type per state with a method per event; new states favor a table; a small closed machine favors one exhaustive match.
- **Hierarchy and regions.** When many states share a transition (cancel from anywhere), nest them under a parent state. When two aspects vary independently, model two machines instead of their product.
- **One writer.** All transitions through one function, with the state field private.

## Where behavior changes unnoticed

- **Unhandled pairs.** An event that was silently ignored in some state now throws, or the reverse. This is the commonest break, and tests rarely send events in the wrong state.
- **Intermediate states.** Old code set flag A, called out, then set flag B; an observer or a re-entrant call saw the state in between. An atomic transition removes that state from view.
- **Order of exit action, transition effect and entry action**, and whether effects run before or after the state is stored. A handler that reads the state during the effect sees a different value.
- **Re-entrancy.** An event raised while another is being handled: processed at once, queued or dropped.
- **Stored state.** Names and encodings of states in databases, caches and messages are data (`data.md`). In-flight records written by the old code must still load.
- **Initial state and defaults** at construction and after deserialization.
- **Timers.** A transition that cancelled or restarted a timer as a side effect of setting a flag.
- **Concurrent events.** Two events arriving together were interleaved in some order by accident; a single transition function may serialize them differently (`concurrency.md`).

## When designs compete

Argue for the design with the fewest representable states beyond the real ones and with every transition readable in one place. Bring the table and the counts: reachable states, representable states, places that write the state. For a protocol where a wrong interleaving loses money or data, propose checking the design itself with a model checker before building it. Concede when the lifecycle has two states and one transition: a boolean is the right machine.

Sources: Harel, "Statecharts: A Visual Formalism for Complex Systems" (Science of Computer Programming, 1987); Strom and Yemini, "Typestate" (IEEE TSE, 1986); Gamma, Helm, Johnson and Vlissides, *Design Patterns* (1994), State; Hughes, "Experiences with QuickCheck: Testing the Hard Stuff and Staying Sane" (2016), for stateful property testing; Lamport, *Specifying Systems* (2002).
