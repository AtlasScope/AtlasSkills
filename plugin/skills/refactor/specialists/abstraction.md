# Abstraction: the right amount, in the right place

An abstraction is worth its cost when it names something that is one thing and will change as one thing. This lens removes the abstractions that fail that test, which is most of its work, and introduces the few that pass it. It distinguishes duplicated knowledge (one rule written twice) from coincidence (two pieces of code that look alike today and answer to different people).

## Look for

- **A helper with a flag per caller**, or a growing list of optional parameters: an abstraction that was wrong and has been patched to fit.
- **The same switch on a type or kind** in several places.
- **Inheritance used for reuse**: subclasses that override a method to do nothing, base classes full of hooks, protected state shared down a hierarchy.
- **Speculative generality**: an interface with one implementation, a type parameter with one instantiation, an option nobody sets, a plug-in point with one plug-in.
- **Middle men**: classes and functions that only forward; wrappers around wrappers.
- **Duplication** in its four forms: identical text; the same shape with different constants; the same algorithm over different types; the same rule expressed in different code (a validation in the form, the API and the database).
- **Dead code**, and code kept alive only by its own tests.

## Moves, and what shows each is safe

- **Inline first.** When an abstraction is wrong, put it back into every caller, delete from each copy what that caller never uses, and only then look at what is truly shared. Inlining is tool-performed (`checked`); the deletions are local and `run`.
- **Merge duplicates by normalizing.** Make the copies textually identical one small proven step at a time, then merge. Never merge two "similar" functions in one edit. Where the copies differ in behavior (one trims, one does not; one rounds per line, one on the total), the merged function keeps both behaviors behind an explicit parameter, and which is right goes to the user.
- **Flag argument to two functions**, each named for what it does.
- **Pass a function instead of a flag** when callers vary one step of a shared algorithm.
- **Conditional to polymorphism** only when the same case analysis appears more than once and new cases are expected. If new operations are what arrive, keep the data closed and use one exhaustive match per operation. Choose by which axis the history shows growing.
- **Inheritance to composition.** Replace a subclass with a delegate or a strategy. Tool support is partial; treat it as `run`.
- **Collapse.** Remove an interface with one implementation, a hierarchy with one leaf, a parameter every caller passes the same value for. Enumerate callers with the compiler before removing a parameter.
- **Delete dead code** after showing it is unreachable: the compiler or a tree-shaker, the dynamic-reference search in `method.md`, and where available evidence from production that it never runs.
- **Generalize last**, and only from at least two present uses that differ.

## Where behavior changes unnoticed

- **Copies that were never the same.** Rounding, null handling, trimming, ordering, default values, error text. Diff the copies character by character before believing they match.
- **Self-calls under delegation.** A base-class method that calls `this.other()` reaches the subclass's override. After replacing inheritance with a delegate, the delegate's self-call reaches only itself. Anything that relied on that open recursion changes silently.
- **Construction order.** A base constructor that calls an overridable method runs it before the subclass's fields exist; restructuring a hierarchy changes which code sees which half-built object.
- **Dispatch.** Method resolution order with multiple inheritance or mixins, default interface methods, extension methods shadowed by members, and overloads resolved by a static type that just changed.
- **Type identity.** `instanceof`, class-name reflection, equality and hashing across a hierarchy, and serialization that records the class.
- **Extracted expressions.** Arguments are evaluated at the call, in the language's order; code moved into a callback captures variables by reference and runs later.
- **Erasure and boxing.** A new generic may box, change overload selection, or erase a distinction the old code made at run time.
- **Exceptions through a new layer.** A callback's exception now passes through code that may catch, wrap or miss it.

## When designs compete

Argue for the design with the fewest concepts a reader must hold, and apply the surplus test in `design.md` to every proposal, including this lens's own. The order of preference stands: delete, merge what is one thing, name a hidden rule, split what changes for two reasons, abstract. Concede duplication gladly where the two copies have different owners or different futures; a little copying costs less than the wrong dependency.

Sources: Metz, "The Wrong Abstraction" (2016); Hunt and Thomas, *The Pragmatic Programmer* (1999), on duplication of knowledge; Fowler, *Refactoring* (2nd ed., 2018); Gamma, Helm, Johnson and Vlissides, *Design Patterns* (1994), on composition over inheritance; Wadler, "The Expression Problem" (1998); Parnas, "Designing Software for Ease of Extension and Contraction" (IEEE TSE, 1979); Liskov and Wing, "A Behavioral Notion of Subtyping" (TOPLAS, 1994).
