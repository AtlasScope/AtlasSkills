# Go

The compiler is fast and strict about names and types, forbids import cycles, and ships a race detector, a fuzzer and a benchmark harness. Its blind spots are implicit: interfaces are satisfied without being named, zero values fill whatever is not set, and slices share memory.

## What can prove a change here

- **Build everything**: `go build ./...` and `go vet ./...` for every operating system, architecture and build tag the project supports. A file excluded by a tag is not compiled, so it is not checked.
- **Tests**: `go test -race -count=1 -shuffle=on ./...`. `-count=1` defeats the cache; `-shuffle` exposes order dependence.
- **Fuzzing** is built in (`go test -fuzz`) and makes a good differential harness: fuzz old against new.
- **Mutation**: go-mutesting or Gremlins.
- **Surface**: `apidiff` or `gorelease` for exported API. **Dead code**: the `deadcode` command, which follows reachability from `main`.
- **Benchmarks**: `go test -bench -benchmem` with benchstat across repeated runs.
- **Static analysis**: staticcheck.

## Tools that transform safely

gopls performs rename, extract, inline and change-signature with full type information. `gofmt -r` and `eg` rewrite by pattern; `go fix` applies migrations the toolchain or a library publishes. Text tools cannot tell a method from another type's method of the same name.

## What changes meaning while still compiling

- **Interface satisfaction is implicit.** Adding, removing or renaming a method silently changes which interfaces a type satisfies. Type assertions and standard-library fast paths (`fmt.Stringer`, `error`, `json.Marshaler`, `io.WriterTo`) then take a different branch with no compile error.
- **Nil interfaces.** An interface holding a nil pointer is not `nil`. Changing a return type between a concrete pointer and an interface flips the result of `err != nil`.
- **Receivers.** A value receiver works on a copy; a pointer receiver does not. The choice also sets which methods are in the method set, and copying a struct that holds a mutex is a bug `go vet` reports.
- **Slices and maps.** A slice of a slice shares the backing array, and `append` may or may not copy, so a write through one can appear in the other. Map iteration order is random. A nil map panics on write. A nil slice and an empty slice encode to JSON as `null` and `[]`.
- **Zero values and struct literals.** A new field is silently zero everywhere. Unkeyed literals break or shift when fields are added or reordered. Adding a non-comparable field makes a struct unusable with `==` and as a map key.
- **Tags and reflection.** JSON, database and configuration names come from struct tags, or from the exported field name when there is no tag. Unexported fields are skipped by encoders.
- **Errors.** Wrapping with `%w` breaks callers that compare with `==`; they need `errors.Is`. Error text that callers match is surface. `recover` works only when called directly by a deferred function.
- **`defer`** runs when the function returns, not when the block ends, and its arguments are evaluated at the `defer` statement. Extracting or inlining a function moves every deferred call inside it.
- **`init` and package variables.** Variables initialize in dependency order, then by the order files reach the compiler (by convention, file name). Moving a declaration to another file or package changes that order.
- **Shadowing.** `:=` in an inner block declares a new variable; moving a line across a block boundary changes which `err` is assigned.
- **Loop variables** are per-iteration from Go 1.22, according to the `go` line in `go.mod`. Changing that line changes what closures and goroutines capture.
- **Goroutines and channels.** A buffered channel in place of an unbuffered one removes a synchronization point. `select` chooses at random among ready cases. A goroutine with nothing to stop it leaks.
- **Embedding** promotes methods. A method added to an embedded type can shadow, collide with, or newly satisfy an interface for the outer type.
- **Type identity.** Moving a type to another package changes `%T`, reflection, and names registered with encoders.
- **Numbers and strings.** Integer overflow wraps silently; `int` is platform-sized; conversions truncate; division truncates toward zero. `len` of a string counts bytes and indexing yields bytes, while `range` yields runes.
- **Time.** `==` on `time.Time` compares the location and monotonic reading too; `Equal` compares the instant.
- **File names.** `_test.go`, `_linux.go` and build-constraint comments decide what is compiled. `//go:embed` and `//go:generate` paths are relative to the file.

## Shapes to aim for

Small interfaces declared by the consumer; functions that accept interfaces and return concrete types; errors as values wrapped with `%w` and inspected with `errors.Is` and `errors.As`; packages named for what they provide, with `internal/` as the boundary; `context.Context` first and never stored; a useful zero value; table-driven tests.

Sources: the Go Programming Language Specification; "Effective Go"; Donovan and Kernighan, *The Go Programming Language* (2015).
