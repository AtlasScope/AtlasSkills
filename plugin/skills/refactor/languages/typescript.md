# TypeScript and JavaScript

Types here are erased at run time and can be switched off with a cast. A green type check proves that the annotated program is consistent; it proves nothing about a value that arrived from JSON, a database or an untyped caller. Plain JavaScript has no checker at all, so its refactors rest on `run`.

## What can prove a change here

- **The type checker**: `tsc --noEmit` under `strict`. Before trusting it, count the holes in the code being moved: `any`, `as` casts, `!` assertions, `@ts-ignore` and `@ts-expect-error`. The counts must not rise.
- **Tests**: the project's runner (Vitest, Jest, `node --test`, Playwright). Mutation analysis with Stryker; properties with fast-check.
- **Exported surface**: `tsc --declaration` output or API Extractor, diffed before and after.
- **Structure**: dependency-cruiser or madge for cycles and forbidden imports; knip for unused exports and files.
- **Bundles**: where a bundler ships the code, compare the list of modules and the size of each entry before and after.

## Tools that transform safely

The TypeScript language service (rename symbol, move to file, extract function, change signature) through an editor or ts-morph is type-aware and updates imports. jscodeshift and ast-grep are syntactic. `eslint --fix` applies rule fixes. In plain JavaScript a rename is a text operation whatever the tool claims.

## What changes meaning while still compiling

- **`this`.** A method passed as a value loses its receiver. A class-field arrow function is created per instance, cannot be overridden through the prototype and has no `super`; a prototype method is the opposite. Converting one to the other changes spying, inheritance and memory.
- **Modules.** Imports are hoisted and evaluated before the importing module's body. A circular import yields a binding that is uninitialized or `undefined` at first use. ES module bindings are live; CommonJS `require` copies. Default-export interop differs between ESM, CJS and bundlers. `export *` silently drops names that collide. A barrel file changes evaluation order and what a bundler can drop.
- **Elided imports.** An import used only as a type is removed from the output. Turning a value import into a type import removes the side effects of loading that module.
- **Truthiness.** `||` against `??`; `if (x)` for `0`, `""` and `NaN`; `==` against `===`. Optional chaining short-circuits the rest of the chain, including calls.
- **Objects.** Spread and `Object.assign` copy shallowly, drop the prototype and non-enumerable properties, and run getters. Integer-like keys enumerate first. `JSON.stringify` omits `undefined` and functions. A class instance turned into a plain object loses its methods and fails `instanceof`.
- **Async.** An `async` function never throws synchronously: a throw becomes a rejection, so a caller's `try` without `await` stops catching it. `return promise` against `return await promise` differs inside `try`. `forEach` does not wait for async callbacks. Sequential awaits rewritten as `Promise.all` run concurrently and fail on the first rejection; `allSettled` does not. An unhandled rejection can end a Node process.
- **Arrays.** `sort` and `reverse` mutate and default to string order; `toSorted` does not mutate. `map(parseInt)` passes the index as the radix.
- **Enums.** A numeric enum has a reverse mapping at run time; a `const enum` is inlined into its users; a union of string literals emits nothing. Switching between them changes the emitted code and anything that iterates the enum.
- **Names at run time.** Decorators with emitted metadata, dependency injection by parameter type, `Function.name` and `constructor.name` under minification, and string keys into objects.
- **Property access with effects.** Getters, setters and `Proxy` make a read or a write run code; caching a read in a local changes how often.
- **Structural typing.** Two types with the same shape are interchangeable; a "new type" needs a brand, and excess-property checks apply only to object literals.
- **Closures.** `var` in a loop shares one binding; `let` gives one per iteration.
- **Dates and numbers.** Months are zero-based; date-only strings parse as UTC and date-time strings as local; every number is a double.
- **UI frameworks.** A component defined inside another is a new component each render and loses its state. Changing a key, the order of hooks, a dependency array, or where state lives changes what renders and when.

## Shapes to aim for

Discriminated unions with a `never` check in the final branch; branded types for identifiers; `unknown` at the boundary, parsed once by the schema library the project already uses; `readonly` data; modules of functions where there is no state to hold; errors as a typed union where callers must handle each case.

Sources: the ECMAScript language specification; the TypeScript Handbook; Vanderkam, *Effective TypeScript* (2nd ed., 2024).
