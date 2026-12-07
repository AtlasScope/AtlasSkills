# C and C++

Here "the tests pass" is weaker evidence than anywhere else, because of undefined behavior: a program that breaks the language's rules may work by accident, and a refactor that changes nothing in the source's meaning can change what the optimizer does with the violation. The preprocessor rewrites text before the compiler sees it, and what is compiled depends on the configuration. Proof has to be assembled from several instruments.

## What can prove a change here

- **More than one compiler and optimization level.** Build with at least two of GCC, Clang and MSVC, at `-O0` and `-O2`, warnings as errors (`-Wall -Wextra`, plus `-Wconversion -Wshadow` where the project can bear it). Different results across compilers or levels signal undefined behavior.
- **Sanitizers** under the full test suite: AddressSanitizer, UndefinedBehaviorSanitizer, ThreadSanitizer, MemorySanitizer. Valgrind where sanitizers are unavailable.
- **Every configuration.** The `#ifdef` matrix, each platform, each feature flag. Code that was not compiled was not checked; list configurations that could not be built.
- **Object-code comparison** for changes claimed to be cosmetic. A rename or a moved declaration should produce the same machine code: compare disassembly, or stripped binaries from a reproducible build. This is the strongest cheap proof available.
- **Fuzzing as a differential harness**: libFuzzer or AFL++ feeding old and new implementations and comparing.
- **Mutation**: Mull. **Static analysis**: clang-tidy, the Clang static analyzer, Cppcheck.
- **ABI**: libabigail's `abidiff` or abi-compliance-checker, and a diff of exported symbols.
- **Benchmarks**: Google Benchmark, with `perf` for profiles.

## Tools that transform safely

clangd renames with full semantic knowledge of the translation units it has indexed. clang-tidy applies fixes for its checks. Clang LibTooling and AST matchers build custom sweeps; Coccinelle does semantic patches for C. Macros and uninstantiated templates are opaque to all of them, and code excluded by the current configuration is not seen.

## What changes meaning while still compiling

- **Undefined behavior**: signed overflow, out-of-bounds access, use after free, uninitialized reads, strict-aliasing violations, data races, unsequenced modifications, invalid shifts. Existing violations found during a refactor are reported and left for the user, in their own step.
- **Evaluation order.** The order in which function arguments are evaluated is unspecified. Extracting an argument into a local fixes an order the compiler may have chosen differently.
- **Construction and destruction order.** Members initialize in declaration order, whatever the initializer list says, and are destroyed in reverse. Locals are destroyed in reverse at scope exit; temporaries at the end of the full expression. Reordering members or moving a declaration moves destructors, including lock releases.
- **Dangling.** Returning or storing a reference, pointer, `string_view`, `span` or iterator to something whose lifetime just got shorter. Containers invalidate iterators on different operations; changing the container changes the rules, the iteration order and the complexity.
- **Special member functions.** Declaring a destructor suppresses the implicit move operations, so moves become copies with no diagnostic. Declaring a move suppresses copy. A new member can delete either.
- **Implicit conversions.** Single-argument constructors and conversion operators without `explicit`; integer promotion; signed against unsigned comparison; narrowing; a pointer converting to `bool` in preference to a user-defined conversion; the platform's `char` signedness and integer widths.
- **Name lookup.** An overload declared in a derived class hides every base overload of that name. Argument-dependent lookup finds free functions in the namespaces of the argument types, so moving a type to another namespace changes which `swap` or `operator<<` is called. Templates look names up in two phases.
- **Virtual functions.** A virtual call in a constructor or destructor reaches the base version. Default arguments on a virtual function are chosen by the static type. Passing a derived object by value slices it.
- **`auto`** deduces a value type, dropping references and `const`, which can turn a reference into a copy.
- **Macros.** An argument is evaluated as many times as it appears. Replacing a macro with a function changes that, along with `__LINE__`, `__FILE__`, stringification, and use in `#if`.
- **The one-definition rule.** Inline functions, templates and class definitions must be identical in every translation unit. A header change with stale object files, or two definitions that differ by a macro, links without complaint and misbehaves.
- **Static initialization.** The order of dynamic initialization across translation units is unspecified; moving a global to another file can make one global read another before it exists.
- **ABI.** Struct layout, alignment and packing; virtual table order; name mangling, which includes parameter types and namespaces; inline functions, templates and default arguments compiled into callers; symbol visibility; memory allocated in one module and freed in another.
- **Exceptions.** Adding `noexcept` turns a throw into termination, and changes whether standard containers move or copy on reallocation. Reordering operations changes the exception-safety guarantee.
- **Floating point.** Fast-math flags, contraction into fused multiply-add, and extended precision make results depend on the shape of the expression.
- **C.** Arrays decay to pointers and `sizeof` then measures the pointer. `errno` is overwritten by any intervening call. Struct padding makes `memcmp` unreliable. `setjmp`, signal handlers and `volatile` have their own rules.
- **Concurrency.** A data race is undefined behavior. `std::mutex` is not recursive; a condition variable needs its predicate rechecked; the destructor of a future from `std::async` blocks.

## Shapes to aim for

Every resource owned by an object that releases it, with no hand-written special members (the rule of zero); `unique_ptr` for ownership; value types and `const` correctness; `enum class`; `std::variant`, `std::optional` and `std::expected` for alternatives and failure; `string_view` and `span` as parameters, never stored; narrow headers, forward declarations and an acyclic include graph. In C: opaque pointers for encapsulation, `static` for internal linkage, one documented owner per allocation, a single cleanup path.

Sources: Stroustrup and Sutter, *C++ Core Guidelines*; Meyers, *Effective Modern C++* (2014); Lakos, *Large-Scale C++ Software Design* (1996); Regehr, "A Guide to Undefined Behavior in C and C++" (2010); Wang et al., "Undefined Behavior: What Happened to My Code?" (APSys, 2012).
