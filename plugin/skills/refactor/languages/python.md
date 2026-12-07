# Python

Nothing is checked until the line runs. A misspelled name, a missing import and a wrong argument count are all run-time errors on the path that reaches them, so a refactor is proven only on the paths that were executed. Type checkers help exactly as far as the code is annotated.

## What can prove a change here

- **Import everything.** `python -m compileall` catches syntax; importing every module (`pytest --collect-only`, or a loop over the package) catches import-time errors and cycles.
- **Type checker**: mypy or pyright, whichever the project runs. Measure what it sees: untyped functions and `Any` flowing through the code being moved are blind spots. The count of `# type: ignore` must not rise.
- **Tests**: pytest or unittest, with branch coverage from coverage.py to find paths never run. Properties with Hypothesis; mutation with mutmut or Cosmic Ray.
- **Warnings as errors**: `python -W error` surfaces deprecations and unawaited coroutines.
- **Surface and structure**: griffe for the public API; import-linter for boundaries; vulture for dead-code candidates (a heuristic; confirm each).

## Tools that transform safely

rope (rename, move, extract) and the refactorings in PyCharm and Pylance resolve names statically and miss dynamic uses. LibCST and Bowler write syntactic codemods that keep formatting. `ruff --fix` and pyupgrade apply fixed rewrites. None gives the guarantee a compiler gives; pair every rename with a text search.

## What changes meaning while still running

- **Defaults are evaluated once**, at definition. A mutable default is shared across calls; replacing it with `None` changes behavior for any caller that relied on the sharing.
- **Closures bind late.** A lambda or inner function created in a loop sees the loop variable's final value.
- **Imports.** `from m import name` copies the binding at import time, so patching `m.name` afterwards does not reach the copy. Test doubles patch by dotted path; moving a function breaks every `patch("old.path.name")`, often silently. Import order runs module-level code in a different order. A file run as a script and also imported exists twice.
- **Names as strings.** `getattr`, `globals()`, `importlib`, entry points, settings that hold dotted paths, task names derived from module paths, logger names from `__name__`, pickles, fixtures injected by parameter name, serializers and ORMs driven by attribute names. Renaming a model field generates a schema migration.
- **Truthiness.** `if x` is false for `0`, `""`, empty containers and any object defining `__bool__` or `__len__`; `if x is not None` is a different test. `x or default` replaces every falsy value.
- **Identity and equality.** `is` against `==`. Defining `__eq__` removes `__hash__`. A dataclass's `eq`, `order` and `frozen` flags change comparison and hashing; a `NamedTuple` is a tuple, and compares equal to one.
- **Numbers.** `//` and `%` floor toward negative infinity; `round` rounds half to even; `bool` is an `int`; `Decimal` arithmetic depends on the context.
- **Iteration.** Generators, `map`, `filter` and `zip` are lazy and single-use; a comprehension turned into a generator moves when errors appear and whether a second pass sees anything. `zip` stops at the shortest input. Dictionaries keep insertion order; sets do not, and the order of a set of strings differs between processes.
- **Exceptions.** `except Exception` does not catch `KeyboardInterrupt`, `SystemExit` or task cancellation; a bare `except` does. A `return` in `finally` discards the exception in flight. `raise ... from` changes the chain a caller may inspect.
- **Classes.** Method resolution order with multiple inheritance decides what `super()` calls. Class attributes are shared by all instances until assigned on one. A `@property` turns attribute access into a call. Field order in a dataclass is the positional order of its constructor.
- **Arguments.** Parameter names are part of the interface for keyword callers. `**kwargs` pass-through hides what is used.
- **Object lifetime.** CPython frees an object when its last reference goes; moving a reference changes when a file closes or a `__del__` runs. Other interpreters differ.
- **Async.** A coroutine that is not awaited does nothing and is truthy. A task with no reference can be collected mid-flight. `gather` and `TaskGroup` differ on failure and cancellation.
- **Text and files.** `str` against `bytes`; the default encoding of `open` depends on the platform unless stated; newline translation in text mode.
- **Decorators** apply bottom-up; a cache on a method keeps `self` alive and returns the same mutable object to every caller.

## Shapes to aim for

Frozen dataclasses for values; `Enum` for closed sets; `Protocol` at seams, defined by the consumer; `NewType` for identifiers; `match` with `assert_never` for exhaustiveness; validation once at the boundary with the library the project already uses; context managers for every resource; module-level functions where there is no state.

Sources: the Python Language Reference and Data Model; Ramalho, *Fluent Python* (2nd ed., 2022); Slatkin, *Effective Python* (2nd ed., 2019).
