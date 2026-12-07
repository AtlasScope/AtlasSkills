# Types: make the invalid unrepresentable

A type is a proof the compiler rechecks on every build. This lens moves facts that are today checked at run time, or remembered by convention, into the shape of the data, so that a wrong program stops compiling. Its measure is the count of representable states that mean nothing: `n` independent booleans admit `2^n` combinations, and the code usually intends three or four.

## Look for

- Flags and nullable fields that are meaningful only together: `isLoading` with `error` with `data`; `shippedAt` that must be set when `status` is `"shipped"`.
- Primitive obsession: identifiers, money, units, durations, paths and e-mail addresses held as bare strings and numbers, so that any two can be swapped.
- Shotgun parsing: the same validity check repeated at many depths, because nothing records that it already passed.
- Sentinels: `-1`, `""`, `0`, a magic date, `null` meaning three different things (unknown, absent, not applicable).
- A `default` or `else` branch that exists only to satisfy the compiler, and the cast, `any`, `Object`, `interface{}` or `unwrap` beside it.
- Partial functions: ones that throw or return garbage for part of their declared input.
- Parallel arrays, positional tuples, and maps with a fixed set of string keys.

## Moves, and what shows each is safe

- **Flags to a sum type** (tagged union, sealed hierarchy, enum with payload). Each case carries exactly the data valid in it. Enumerate the combinations the code can reach today first; any reachable combination with no case in the new type is behavior, and it either gets a case or goes to the user. Grade: `checked` for uses the compiler sees, `run` for anything serialized or compared.
- **Parse, don't validate.** At the boundary, convert raw input once into a type that can only be built from valid input (a smart constructor with a private representation). Inner checks then become unreachable and can go. Removing an inner check is safe only when every constructor of the value is closed; prove that by making the raw constructor private and compiling. The error now surfaces earlier, at the boundary: its type, text and timing are on the surface and must match what a caller saw before.
- **Newtypes for identifiers and units** (branded types, value classes, named types). Zero run-time cost in most languages. Check equality, hashing, ordering, string formatting and serialization of the wrapper against the primitive it replaced.
- **Sentinel to option.** Split each meaning of `null` into its own case. Every comparison against the old sentinel is a use to find by tool and by text.
- **Total functions.** Narrow the parameter type until every input has an answer, or widen the result type until every outcome is in it. Then delete the unreachable branch the compiler now proves dead.
- **Exhaustive matching.** Remove the catch-all branch and let the compiler demand each case. A catch-all that was reachable carried behavior for values nobody listed; find what reached it before removing it.
- **Typestate.** Give each stage of a protocol its own type, so an operation exists only where it is legal (an unopened connection has no `send`). Use it where misuse has actually happened; it costs readers a concept.
- **Group what travels together** into one product type, and replace parallel collections with a collection of records.

## Where behavior changes unnoticed

- **Serialized shape.** A union serializes differently from the flags it replaced. Keep the stored and wire shape fixed and map at the boundary (`data.md`), or it is an interface change.
- **Equality, hashing, ordering.** A wrapper may compare by reference where the primitive compared by value, or sort differently, or hash into a different bucket.
- **Persisted enums.** Reordering changes ordinals; renaming changes stored names.
- **Variance.** A public function may accept no less and return no more than before. Narrowing a parameter or widening a result breaks callers, and structural type systems accept look-alikes a nominal rename would have separated.
- **Run-time type tests.** `instanceof`, reflection, pattern matches on class, and ORMs that map by class or field name all observe the change.
- **Checks that moved.** Validation that ran late and now runs early changes which error wins when two things are wrong, and whether earlier effects happened first.
- **Erased types.** Brands and generics vanish at run time; a value arriving from JSON, a database or an untyped caller has the type only by assertion. The boundary parse is what makes the type true.

## When designs compete

Argue for the design with the fewest representable invalid states and the fewest places that re-check what a type could carry. Report the count before and after. Concede when a type would need a concept more expensive than the bug it prevents, or when the data crosses a boundary so often that mapping dominates.

Sources: King, "Parse, Don't Validate" (2019); Minsky, "Effective ML Revisited" (2011), for making illegal states unrepresentable; Wlaschin, *Domain Modeling Made Functional* (2018); Strom and Yemini, "Typestate" (IEEE TSE, 1986); Fowler, *Refactoring* (2nd ed., 2018), Replace Primitive with Object.
