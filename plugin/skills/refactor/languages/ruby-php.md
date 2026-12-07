# Ruby and PHP

Both languages resolve names at run time and both are mostly met inside a framework that maps names to behavior by convention: a class name is a table, a method name is a route, an attribute or a relationship. A rename is therefore a behavior change until shown otherwise, and proof here is nearly all `run`.

## What can prove a change here

**Ruby**
- Load everything: eager-load the application and run the autoloader's naming check, so a constant that no longer matches its file fails now instead of in production.
- Tests: RSpec or Minitest, with branch coverage from SimpleCov. Mutation with mutant where the project is licensed for it.
- Types where adopted: Sorbet, or Steep with RBS. Check how strictly each file is typed.
- RuboCop for a syntax and lint baseline; Packwerk for boundaries; production usage data, where the project collects it, for dead code.

**PHP**
- `php -l` on every file, and the autoloader's strict mapping check (`composer dump-autoload --strict-psr`).
- Static analysis: PHPStan or Psalm at the project's level. The baseline file of accepted errors must not grow.
- Tests: PHPUnit or Pest. Mutation with Infection.
- Deptrac for boundaries. Run under the PHP versions the project supports; comparison rules differ between 7 and 8.

## Tools that transform safely

Ruby: RuboCop's safe autocorrections (`-a`; `-A` includes unsafe ones), Synvert, and an IDE's rename, none of which can see dynamic dispatch. PHP: Rector is type-aware through PHPStan and is the strongest tool on either side; PhpStorm's refactorings are reliable for typed code. Pair every rename with a text search for the name as a string and a symbol.

## Ruby: what changes meaning while still running

- **Dispatch by name.** `send`, `public_send`, `method_missing`, `define_method`, `const_get`, `constantize`, `delegate`, `alias_method`. Framework conventions tie model names to tables and foreign keys, controllers to routes and view paths, and jobs, polymorphic associations, single-table inheritance and serialized columns to stored class names. Jobs already queued carry the old name.
- **Autoloading.** A constant must live at the path its name implies. Reopened classes and patches depend on load order.
- **Ancestors.** `include`, `prepend` and `extend` order sets what `super` reaches.
- **Callbacks** run in definition order, and `after_save` and `after_commit` differ by a transaction. Methods that skip callbacks and validations look like the ones that do not.
- **Lazy relations.** A query runs when enumerated; `count`, `size` and `length` differ in whether they hit the database; eager-loading options differ in the SQL they produce; batch iteration imposes its own order.
- **Truthiness.** Only `nil` and `false` are falsy; `0` and `""` are true. `||=` recomputes when the memoized value is `nil` or `false`.
- **Blocks.** `return` inside a proc returns from the enclosing method; inside a lambda, from the lambda. Extracting a block's body into a method changes `return`, `self` and captured locals. `instance_eval` changes `self`.
- **Visibility and constants are lexical.** A method moved below `private` becomes private. `module A::B` and nested `module A; module B` resolve constants differently.
- **Mutation.** The frozen-string-literal comment is per file, so moving code between files can raise or stop raising on `<<`. Bang methods such as `gsub!` return `nil` when nothing changed.
- **Equality and keys.** `==`, `eql?` and `equal?`; symbol against string keys; `fetch` against `[]`.
- **Sorting and numbers.** `sort_by` is not stable. Integer division floors. Time-zone-aware and plain time methods return different instants.
- **Shared state.** Class variables are shared across a hierarchy; development reloads code and production does not.

## PHP: what changes meaning while still running

- **Loose comparison.** `==`, `switch`, `in_array` and `array_search` coerce by default; `===` and `match` do not, and `match` throws when no arm matches. Converting `switch` to `match` changes results. `"0"` is falsy. `??` tests existence where `?:` tests truthiness.
- **`strict_types` is per file and governs calls made from that file.** Moving a call site between files changes whether `"5"` is accepted as an integer. Adding the declaration is a behavior change for the user to approve.
- **Arrays are values, objects are handles.** Replacing an array with an object turns a copy into shared state. Numeric string keys become integers. `array_merge` renumbers where `+` keeps the first. `array_filter` keeps keys, so the result encodes to JSON as an object until reindexed. A `foreach` by reference leaves the reference alive after the loop.
- **Names as strings.** Callables as strings and arrays, variable variables, `new $class`, `compact` and `extract`, magic `__get`, `__set` and `__call`. Named arguments make parameter names surface.
- **Serialization** stores class names, property names and visibility; renaming or moving a class breaks stored sessions, caches and queued jobs.
- **Autoloading.** Class names are case-insensitive but file systems may not be. Functions and constants are not autoloaded, and an unqualified function call falls back to the global namespace.
- **Errors.** Whether an undefined key or variable is a warning that continues or an exception depends on the configured handler. `catch (Exception)` misses `Error` and its subclasses.
- **Object lifetime.** Destructors run when the last reference goes. Under a long-running worker, static properties and singletons persist between requests, where under a per-request runtime they reset.
- **Dates.** `DateTime` mutates in place; `DateTimeImmutable` returns a new object, so a call whose result is discarded does nothing.
- **Output.** Anything sent before a header, including whitespace outside the PHP tags, prevents that header.
- **Frameworks.** Container wiring by type hint; model attributes, accessors and relationships by method name; table names from class names; stored polymorphic types; view, route and configuration caches; entity proxies that need non-final classes, with constructors that are skipped on hydration; templates that call getters by name; hooks registered by string.

## Shapes to aim for

Ruby: plain objects for rules, named for the concept and given their collaborators explicitly; frozen value objects (`Data`, `Struct`); keyword arguments; explicit orchestration in place of callback chains, with the old order preserved. PHP: typed properties and `readonly` value objects; backed enums; array shapes documented for the analyzer first, then replaced by objects; constructor injection; the analysis level raised without growing the baseline.

Sources: the Ruby and PHP language references; Metz, *Practical Object-Oriented Design* (2nd ed., 2018); the PSR-4 autoloading standard.
