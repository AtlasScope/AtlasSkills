# Java, Kotlin and Scala

The JVM has the most complete refactoring engines of any platform and static types throughout. It also has the heaviest use of reflection: frameworks find classes, methods and fields by name, wrap objects in proxies, and wire them together at run time, where the compiler sees nothing.

## What can prove a change here

- **Compilers**, with warnings as errors where the project allows; Error Prone and NullAway for Java; the Kotlin and Scala compilers' exhaustiveness checks.
- **Tests**: JUnit, TestNG, Kotest, ScalaTest, including the slices that start the framework's container. A unit test with hand-built objects does not exercise proxies or injection.
- **Mutation**: PIT. **Properties**: jqwik, Kotest property testing, ScalaCheck. **Concurrency**: jcstress. **Benchmarks**: JMH.
- **Surface**: japicmp or Revapi for Java; the Kotlin binary-compatibility validator; MiMa for Scala.
- **Structure**: ArchUnit rules and `jdeps`.

## Tools that transform safely

IntelliJ IDEA's refactorings (rename, move, change signature, extract, inline, pull up, push down, safe delete) are type-aware and report conflicts before applying; read the conflict list, because it names the cases that would change behavior. OpenRewrite recipes and Error Prone's Refaster apply type-aware rewrites across a codebase; Scalafix does the same for Scala.

## What changes meaning while still compiling

- **Overloads resolve at compile time**, by declared type. Changing a variable's declared type selects another overload. Autoboxing joins in: `list.remove(int)` removes by index and `remove(Object)` by value.
- **Boxed equality.** `==` on `Integer` and `Long` compares references outside a small cached range. Unboxing `null` throws.
- **Binary compatibility differs from source compatibility.** Compile-time constants are copied into callers. Changing a return type, adding a parameter or moving a static method breaks already-compiled callers even when the source would recompile.
- **Initialization order.** In Java, a superclass constructor that calls an overridable method runs it before the subclass's fields are assigned. In Kotlin, property initializers and `init` blocks run in textual order, so reordering declarations changes results. In Scala, a `val` in a trait is `null` or zero until its initializer runs, in linearization order.
- **Generated members.** Records, Kotlin data classes and Scala case classes derive `equals`, `hashCode`, `toString`, `copy` and positional destructuring from the primary constructor. Adding or reordering a property changes all of them. Converting a class to a record renames its accessors.
- **Proxies.** Framework annotations such as `@Transactional`, `@Cacheable` and `@Async` take effect only on calls that pass through the proxy. A call from one method to another in the same object bypasses it, so extracting an annotated method inside a class does nothing. Making a class or method `final` or `private` disables proxying. Moving the annotation moves the transaction boundary.
- **Injection.** Beans are found by type, name and package scan. A second implementation of an interface makes injection ambiguous; moving a class out of a scanned package removes it.
- **Serialization and mapping.** JSON property names come from getters or fields; persistent entities map columns from field names and need non-final classes with a no-argument constructor; Java serialization depends on class name, field names and `serialVersionUID`.
- **Persistence.** Lazy associations fail outside the session; flush timing and dirty checking depend on where the transaction ends; `equals` on an entity interacts with proxies.
- **Collections and streams.** `HashMap` order is unspecified and changes with capacity. `Stream.toList()` and `List.of` are unmodifiable where `Collectors.toList()` was not. `Collectors.toMap` throws on a duplicate key where `put` overwrote. Streams are lazy and single-use; `parallel()` loses encounter order in `forEach`.
- **Numbers and text.** `BigDecimal.equals` compares scale, so `2.0` and `2.00` differ; `compareTo` does not. Integer overflow is silent. `toLowerCase()` and `String.format` use the default locale.
- **Exceptions.** A `return` in `finally` discards the exception. Try-with-resources closes in reverse order and attaches close failures as suppressed.
- **Erasure.** Generic type arguments are gone at run time; two overloads that differ only in them collide.
- **Kotlin and Java together.** A Kotlin file's top-level functions compile into a class named after the file, so renaming the file breaks Java callers. Default arguments are invisible to Java without `@JvmOverloads`. `inline` functions are copied into callers. Members win over extension functions, and extensions resolve statically. Annotating Java nullability makes Kotlin insert checks that throw earlier.
- **Coroutines.** Every `suspend` call is a suspension point; a different dispatcher is a different thread; cancellation arrives as an exception that must not be swallowed. A sequence or cold flow does nothing until collected.
- **Scala.** A `Future` starts when it is created, so moving its definition moves when work begins; lazy effect types start when run. Implicit or `given` resolution depends on imports and scope, and a new instance in scope is picked up silently.
- **Thread-locals** do not follow work onto another pool.

## Shapes to aim for

Sealed hierarchies with records, data classes or case classes, matched exhaustively; immutable values; constructor injection; packages by feature with package-private or `internal` visibility as the boundary; `Optional` and nullable types at returns, never in fields that are always set; composition over inheritance.

Sources: Bloch, *Effective Java* (3rd ed., 2018); Gosling et al., *The Java Language Specification*, chapter 13, on binary compatibility; Goetz et al., *Java Concurrency in Practice* (2006); the Kotlin and Scala language references.
