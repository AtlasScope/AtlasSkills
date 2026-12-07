# C# and F#

Roslyn gives C# a compiler that is also a refactoring engine, and F# has one of the strictest type systems in wide use. The traps are in what is deferred (LINQ, async), what is copied (structs, constants) and what frameworks find by name.

## What can prove a change here

- **The compiler with warnings as errors**, nullable reference types enabled, and the project's analyzers. Nullable annotations are compile-time claims; nothing enforces them at run time, and `!` switches them off. In F#, treat incomplete-match warnings as errors.
- **Tests**: xUnit, NUnit, MSTest, Expecto, including the ones that start the host and its container.
- **Mutation**: Stryker.NET. **Properties**: FsCheck, CsCheck. **Concurrency**: Coyote, which explores interleavings deterministically. **Benchmarks**: BenchmarkDotNet.
- **Surface**: the public API analyzers, or package validation and ApiCompat against the previous build.
- **Structure**: ArchUnitNET or NDepend rules.

## Tools that transform safely

Visual Studio's and Rider's refactorings are built on the compiler's own model and are type-aware. For a sweep, write a Roslyn analyzer with a code fix and apply it with `dotnet format analyzers`. F# tooling is thinner: rename is reliable, larger moves are manual, and file order in the project is part of the program.

## What changes meaning while still compiling

- **Values compiled into callers.** `const` values and optional-parameter defaults are baked into the calling assembly. Adding an optional parameter breaks compiled callers. A field turned into a property breaks binary compatibility and anything using reflection or `ref`.
- **Struct against class.** Assignment copies a struct. A mutable struct reached through a property, a `readonly` field or a `foreach` variable is mutated on a temporary copy, silently. Converting between struct and class changes equality, default values and aliasing.
- **Records.** Equality is by value, `ToString` and deconstruction are generated, and `with` copies. Converting a class to a record changes how it behaves as a dictionary key and in comparisons.
- **Binding.** An instance method always wins over an extension method, so adding one silently takes over calls. A changed `using` changes which extension binds. `new` hides where `override` replaces, and the static type decides which runs. Parameter names are surface for named arguments.
- **Initialization.** Field initializers run before the base constructor, and a virtual call from a base constructor runs the override before the derived constructor body. Adding or removing a static constructor changes when static fields initialize.
- **LINQ is deferred.** A query runs each time it is enumerated. Against a database provider, the same lambda is translated to SQL; moving a `ToList` or `AsEnumerable` moves a filter between the server and memory, changing null semantics, case sensitivity, cost, and whether the expression can be translated at all.
- **Async.** Returning a task without `await` changes when exceptions surface, and with `using` in the method it disposes the resource before the work finishes. `async void` cannot be awaited and its exceptions end the process. Blocking on `.Result` deadlocks where a synchronization context exists. `ConfigureAwait(false)` changes which thread continues. `AsyncLocal` flows with the call; thread-static does not.
- **Disposal scope.** `using var` disposes at the end of the enclosing block, later than a `using` statement with braces did.
- **Captures.** `foreach` gives a fresh variable per iteration; `for` does not. Primary-constructor parameters are captured as mutable state.
- **Exceptions.** `throw ex` resets the stack trace where `throw` keeps it. Exception filters run before the stack unwinds.
- **Equality and text.** `==` on reference types compares references unless overloaded. String comparison and case conversion are culture-sensitive unless told otherwise. Integer overflow is unchecked by default. `DateTime` carries a `Kind` that conversions honor.
- **Names found at run time.** Model binding and routing by property and class name; JSON property names and naming policy; ORM tables and columns by convention, with a migration generated from any rename; container registrations, where the last registration wins and a singleton that captures a scoped service keeps it alive; `[CallerMemberName]`, which changes when a method is extracted; change notification by property-name string.
- **Events.** Handlers run in subscription order and keep the subscriber alive.

## F# in particular

- **Order is semantics.** Files compile in project order and declarations top to bottom. Moving a file or a definition changes what is in scope and, for values with effects, when they run.
- **Values against functions.** `let x = compute ()` runs once at initialization; `let x () = compute ()` runs per call. A partial application evaluates whatever precedes the lambda once.
- **`async` is cold, `task` is hot.** An `async` block does nothing until started; a `task` block starts at once. Converting between them changes when work begins and how cancellation flows.
- **`seq` is lazy and re-evaluated** on each enumeration.
- **Structural equality and comparison** are generated for records and unions; union case order and record field order define the comparison.
- **Inference runs left to right**, so adding an overload or reordering a pipeline can change an inferred type. Records with the same field names resolve to the most recent declaration.

## Shapes to aim for

Records and `readonly struct` for values; discriminated unions in F#, and in C# a closed hierarchy of sealed records matched by a `switch` expression; nullable reference types on; constructor injection; narrow interfaces only at real seams; `Result` and `Option` in F# for expected failures; features grouped in vertical slices.

Sources: the C# language specification; Cwalina, Barton and Abrams, *Framework Design Guidelines* (3rd ed., 2020), for compatibility rules; Cleary, *Concurrency in C# Cookbook* (2nd ed., 2019); the F# language specification; Wlaschin, *Domain Modeling Made Functional* (2018).
