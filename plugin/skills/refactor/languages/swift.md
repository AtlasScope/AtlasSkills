# Swift and Objective-C

Swift's compiler proves optionals, exhaustive switches and, under strict concurrency, actor isolation. Its refactoring tools are weaker than the JVM's or .NET's, so more of the work is graded `run`. Apple's frameworks find a great deal by string: classes in interface files, keys in archives, selectors, key paths.

## What can prove a change here

- **The compiler for every target, platform and configuration**: code under `#if DEBUG`, `#if os(...)` or `canImport` is checked only where it is compiled. Turn on complete strict-concurrency checking where the project allows.
- **Tests**: XCTest or Swift Testing, on a simulator or device through the project's own build commands. UI tests find elements by accessibility identifier.
- **Sanitizers**: Thread Sanitizer, Address Sanitizer and the Main Thread Checker.
- **Surface**: `swift package diagnose-api-breaking-changes` (swift-api-digester).
- **Mutation**: Muter. **Snapshots** of rendered views, with device, OS and scale pinned.
- **Unused code**: Periphery.
- **Instruments** for time, allocations and leaks.

## Tools that transform safely

Xcode's rename reaches Swift, Objective-C and, partly, interface files; its other refactorings are few. SourceKit-LSP renames across a package. SwiftSyntax rewriters handle sweeps. Check interface files, asset catalogs and property lists by text search after any rename.

## What changes meaning while still compiling

- **Struct against class.** A struct is copied on assignment and has no identity; a class is shared. Converting one to the other changes who sees a mutation, what `let` freezes, and thread safety. Only classes and actors have `deinit`.
- **Lifetime.** Swift may release an object after its last use, before the end of scope. A closure, a stored property or a `Task` that captures `self` strongly extends its life or creates a cycle; `[weak self]` makes the work quietly not happen once the owner is gone. When `deinit` runs is observable: observers removed, files closed, subscriptions cancelled.
- **Dispatch.** A method declared in the protocol body is dispatched dynamically; one declared only in a protocol extension is chosen by the static type. Moving a declaration between the two changes which implementation runs. Methods in class extensions cannot be overridden unless they are `@objc`. Key-value observing and swizzling need `@objc dynamic`.
- **Optionals.** Optional chaining turns a call on `nil` into nothing, silently. `try?` discards the error. `??` evaluates its right side lazily. Implicitly unwrapped values trap.
- **Traps.** Arithmetic overflow, out-of-range indexing, failed `as!` and `precondition` stop the process in release builds; `assert` does not. Replacing one with a recoverable path changes behavior.
- **`defer`** runs at scope exit in reverse order; moving code across a scope moves it.
- **Actors are re-entrant.** Every `await` inside an actor method lets other calls in, and state may have changed on return. Splitting a synchronous method around an `await` breaks invariants it used to hold.
- **Isolation.** `@MainActor` on or off a function changes the thread and adds a hop, which reorders interface updates. `Task {}` inherits the actor and priority; `Task.detached` inherits neither. Unstructured tasks are not cancelled with their creator.
- **From queues and callbacks to async.** A serial queue runs blocks in order; an actor makes no such promise across suspension points. A continuation must be resumed exactly once.
- **Combine.** A subscription lives as long as its cancellable is stored; moving that storage ends it. `@Published` emits before the property holds the new value.
- **SwiftUI identity.** A view's state belongs to its position in the view tree and its `id`. Wrapping a view in a condition, extracting a branch, or changing an `id` resets `@State` and changes transitions. An `@ObservedObject` is recreated with its parent where a `@StateObject` is kept. Modifier order is meaning.
- **Synthesized conformances.** `Codable` keys come from property names; `Equatable` and `Hashable` cover every stored property; `CaseIterable` and enum `Comparable` follow case order. Adding, renaming or reordering changes them.
- **Names in files.** Class and module names in storyboards and nib files; outlets and actions; archive keys and archived class names (a class moved to another module no longer unarchives unless its Objective-C name is pinned); defaults keys; Core Data entity and attribute names; localization keys; asset names; notification names; URL schemes.
- **Collections and strings.** `Dictionary` and `Set` order differs per process. `sort` is not documented as stable. `String.count` counts grapheme clusters, which differs from `NSString.length`; ranges do not convert freely between them.
- **Modules.** `@inlinable` code and `@frozen` layouts are compiled into clients of a library built for evolution. Moving a type to another module changes its mangled name and its printed name.

## Objective-C in particular

- **Messages to `nil` return zero.** A Swift port with non-optional types traps or must decide what the Objective-C code never decided.
- **Nullability annotations set the Swift types** callers see; changing one breaks them. Unannotated headers import as implicitly unwrapped.
- **Categories** that define the same selector collide, with an undefined winner. `+load` and `+initialize` run at times that depend on linking and first use.
- **Key-value coding and observing** use strings, and direct instance-variable access bypasses setters and their observers.
- **Property attributes** (`copy`, `atomic`, `weak`) are behavior.
- **Blocks** capture strongly unless told otherwise.

## Shapes to aim for

Enums with associated values, switched without `default`; structs for values; protocol requirements declared in the protocol body, with protocols only at real seams; state owned by an actor or isolated to the main actor; structured concurrency; dependencies passed through initializers; small views with one clear owner for each piece of state.

Sources: *The Swift Programming Language*, including its reference on memory safety and concurrency; the Swift API Design Guidelines; the Swift Evolution proposals on actors and structured concurrency (SE-0304, SE-0306).
