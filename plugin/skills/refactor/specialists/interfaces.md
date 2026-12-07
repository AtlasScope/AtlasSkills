# Interfaces: what other people's code depends on

An interface is every observable fact some caller could have come to rely on, whether or not anyone promised it. With enough callers, all of them are relied on. This lens inventories that surface, proves an internal refactor left it untouched, and, where the interface itself must change, moves callers across without a moment when something is broken.

## Look for

Anything code outside this unit touches: exported functions, classes and types; HTTP and RPC endpoints with their status codes, headers and bodies; command-line flags, exit codes, and what goes to stdout against stderr; events and messages; configuration keys and environment variables; file formats; error codes and error text; log lines and metric names something else parses; URLs and deep links; default values.

Compatibility comes in four kinds, and a change can keep one and break another: **source** (callers still compile), **binary** (already-compiled callers still link and run), **wire** (other processes and versions still understand the bytes), and **behavioral** (same inputs, same observable results).

## Moves, and what shows each is safe

- **Diff the exported surface mechanically.** Extract the public API before and after and compare: declaration output or API Extractor for TypeScript; `cargo public-api` or `cargo-semver-checks`; `apidiff` or `gorelease` for Go; japicmp or Revapi for the JVM; the public API analyzers for .NET; griffe for Python; libabigail or abi-compliance-checker for C and C++; an OpenAPI diff, `buf breaking` for Protocol Buffers, a schema diff for GraphQL. For an internal refactor, an empty diff is the proof, grade `checked`. It covers names and types; behavior still needs `run`.
- **Parallel change.** Expand: add the new form beside the old, with the old delegating to the new so there is one implementation. Migrate: move callers one at a time, each step green. Contract: remove the old form. Contracting needs the user's go wherever a caller outside the repository may exist.
- **Narrow the surface.** Remove from the interface what no consumer uses. Legitimate only in a closed world, where every consumer can be enumerated; otherwise deprecate and report.
- **Keep the old shape as an adapter** over new internals when callers cannot move.
- **Record and replay at the boundary.** Capture real requests and responses, or command lines and output, and compare byte for byte (`scripts/golden.mjs`). Where consumers publish what they expect, run their contract tests.
- **Evolve wire formats additively.** New fields optional with defaults; unknown fields preserved and ignored; field numbers and names never reused; no change of a field's type or meaning.

## What breaks, by kind

- **Function signatures.** A new required parameter breaks source. A new optional parameter keeps source and breaks binary on the JVM, .NET and C++, and can change overload resolution, reflection on arity, and positional callers when it is not last. A narrower parameter type or a wider return type breaks callers. A new method on an interface breaks implementers. A new enum case breaks exhaustive matches. A new overload can capture calls that used to resolve elsewhere.
- **Values compiled into callers.** Default arguments in C# and C++, constants in Java and C#, inline functions, macros and generics instantiated in the caller keep their old value until the caller is rebuilt.
- **Layout and linkage.** Field order, size and alignment of a struct; virtual table order; a field turned into a property; `final`, `sealed` or visibility added.
- **Errors.** A different exception type, an added checked exception, a different status code, a changed message that a caller matches, an error that became a return value.
- **Wire.** A renamed JSON key; `null` against an absent key against an empty value; `1` against `1.0`; integer against string identifiers; date and number formats; key order where a consumer hashes or signs the body; a new enum value sent to an old reader; changed pagination defaults; header names and casing.
- **Command line.** Flag names and defaults, exit codes, which stream output goes to, prompts when input is not a terminal, colour and width detection.
- **Events.** Ordering, duplicates, the moment of emission relative to the commit, and schema.

## Where behavior changes unnoticed

Defaults; the order of items in a response nobody sorted; whitespace and trailing newlines; timing a caller's timeout depends on; how many calls are made to a downstream service; idempotency of a retried request; laziness of a returned collection; whether a returned object is a copy or a live view; thread or task on which a callback runs.

## When designs compete

Argue for the smallest and most stable surface, and weigh every design by its migration: callers to move, time with two forms alive, and what cannot be migrated because its callers are out of reach. Bring the surface diff for each design. Concede when keeping an awkward interface costs less than moving everyone off it, and say so plainly instead of wrapping it in a second interface.

Sources: Winters, Manshreck and Wright, *Software Engineering at Google* (2020), for Hyrum's law; Sato, "Parallel Change" (2014); Bloch, "How to Design a Good API and Why It Matters" (OOPSLA Companion, 2006); des Rivières, "Evolving Java-based APIs" (Eclipse, 2001, revised 2007); Kleppmann, *Designing Data-Intensive Applications* (2017), chapter 4; Preston-Werner, "Semantic Versioning 2.0.0".
