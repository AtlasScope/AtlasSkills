# Rust

The compiler proves more here than in any other mainstream language: ownership, lifetimes, exhaustive matching, and freedom from data races in safe code. A refactor that compiles has cleared a high bar. What it has not cleared is listed below, and most of it concerns when things are dropped, what panics, and what `unsafe` code assumed.

## What can prove a change here

- **The compiler across the whole matrix**: `cargo check --all-targets` for every feature combination the crate supports (cargo-hack's feature powerset) and every target with `cfg`-gated code. Code under a disabled `cfg` is not compiled.
- **Clippy**, with the project's lints.
- **Tests, including doc tests**: `cargo test`. Properties with proptest or quickcheck; fuzzing with cargo-fuzz; mutation with cargo-mutants.
- **Miri** (`cargo miri test`) for undefined behavior wherever `unsafe` is in or near the code being moved.
- **Loom or Shuttle** for exploring interleavings of concurrent code.
- **Surface**: cargo-semver-checks and `cargo public-api`.
- **Benchmarks**: Criterion; instruction counts for stability in CI.
- **Macros**: `cargo expand` to read what a macro generates before and after.

## Tools that transform safely

rust-analyzer performs rename, extract function, variable and module, inline, and structural search and replace with type information. `cargo fix` and `cargo clippy --fix` apply compiler and lint suggestions. Macros hide code from all of them: a name built inside `macro_rules!` or a procedural macro is not renamed.

## What changes meaning while still compiling

- **Drop order.** Locals drop in reverse order of declaration; struct fields in declaration order; temporaries at the end of the statement, with edition-dependent rules for `if let` and tail expressions. `let _ = make()` drops the new value at once, and `let _guard = make()` holds it to scope end. `let _ = x` on an existing binding moves nothing: `x` still lives until its own scope ends. To end a value early, call `drop(x)`. Passing a value into a function drops it earlier. Reordering fields or introducing a binding therefore moves destructors, and a lock guard's lifetime is the critical section. A guard held one statement longer is a deadlock; one statement shorter is a race window.
- **Panics.** Indexing, slicing, `unwrap`, `expect`, `RefCell` borrows and integer division can panic. Replacing indexing with `get` turns a panic into a value. Arithmetic overflow panics in debug builds and wraps in release builds. A panic while a `Mutex` is held poisons it.
- **Casts.** `as` truncates integers silently and saturates floats to integers. `usize` is platform-sized.
- **Method resolution.** Inherent methods win over trait methods, with auto-ref and auto-deref applied along the way. A new inherent method, a new trait in scope or a new `Deref` impl can change which function a call reaches.
- **Auto traits.** Changing a field can silently remove `Send`, `Sync`, `Unpin` or `UnwindSafe` from a public type; the error appears in a downstream crate. Adding a type or lifetime parameter changes variance.
- **`Copy`.** Deriving it turns moves into copies, so code that used to transfer state now duplicates it. `clone` on `Rc` and `Arc` shares; on most other types it copies.
- **Derived impls follow declaration order.** `PartialOrd`, `Ord`, `Hash` and `Debug` are derived field by field and variant by variant. Reordering fields or variants changes sorting, hashing, discriminant values and printed output.
- **Iterators.** Adapters are lazy: a `map` that is never consumed does nothing. `HashMap` and `HashSet` iterate in an order that differs per process; `BTreeMap` is sorted. `sort` is stable and `sort_unstable` is not. Summing floats in another order changes the result.
- **Closures** capture individual fields since the 2021 edition, which changes what is borrowed and when captured values drop.
- **Async.** A future does nothing until polled. Dropping one cancels it at whichever `.await` it had reached, so moving an await into or out of a `select!` branch changes what can be lost. A `std::sync::Mutex` guard held across `.await` blocks the executor or makes the future non-`Send`.
- **Serialization.** Serde derives names from fields and variants and picks the enum representation from attributes. A rename changes the wire format unless pinned with `#[serde(rename)]`.
- **`unsafe`.** Safe code around an `unsafe` block often upholds its invariants: a length, an alignment, an initialization order, no aliasing. Read every `unsafe` block in the module and its safety comment before changing anything it could depend on, and run Miri after.
- **Layout and FFI.** `#[repr(C)]` field order is ABI. Default layout is unspecified, which matters only to `unsafe` and FFI code.
- **Semver.** Adding a field to a struct whose fields are all public, or a variant to an enum without `#[non_exhaustive]`, breaks downstream code. A `pub use` defines the public path; moving the item behind it is invisible, moving the re-export is not.
- **`const` against `static`.** A `const` is copied into each use; a `static` is one location.
- **`?` and `From`.** A new `From` impl changes which conversion `?` applies. `Box<dyn Error>` downcasts depend on the concrete type.
- **Features.** Cargo unifies features across a workspace, so enabling one in one crate changes another's build.

## Shapes to aim for

Enums carrying data, matched exhaustively with no wildcard arm on enums the crate owns; newtypes for identifiers and units; `TryFrom` and `FromStr` at the boundary so inner code holds only valid values; typestate through generic parameters where a protocol has been misused; one error enum per library boundary; borrowing over cloning; module privacy as the boundary; traits only where there are two implementations or a real seam.

Sources: The Rust Reference; the Rust API Guidelines; the Rustonomicon, for `unsafe` invariants; Gjengset, *Rust for Rustaceans* (2021).
