# Mechanical change: one transformation, hundreds of sites

When the same change must be made in four hundred places, the work is to write the transformation once as a program over the syntax tree, review that program and a sample of its output, and let a tool apply it. Editing site by site drifts: the three-hundredth edit is not the same edit as the third, and nobody reviews four hundred hunks. This lens turns a sweep into something that can be rerun, counted and proven complete.

## Tools

Use the most semantic tool the language has. In rising order of what they understand:

- **Text** (`sed`, regular expressions): only for what is truly text, such as a string in documentation.
- **Syntax**: Comby, ast-grep, Semgrep autofix, tree-sitter queries; jscodeshift; LibCST; `gofmt -r`; Coccinelle for C; Synvert and RuboCop autocorrect for Ruby; SwiftSyntax rewriters.
- **Syntax with types and symbols**: the language server's rename and change-signature; ts-morph; `gopls` and `go fix`; rust-analyzer's structural search and replace and `cargo fix`; OpenRewrite and Error Prone's Refaster for the JVM; IntelliJ structural search and replace; Roslyn analyzers with code fixes; clang-tidy and Clang LibTooling; Rector for PHP.

A syntactic tool cannot tell two symbols with the same name apart. Where only a syntactic tool exists, the census below carries that weight.

## Method

1. **State the pattern exactly**: what matches, with its type or symbol constraint, and what it becomes. List the variants deliberately: aliased and renamed imports, destructuring, re-exports, a method passed as a value, calls through `apply`, `bind` or reflection, uses inside strings, templates and comments, generated code, tests, configuration, documentation.
2. **Census.** Count the sites two ways before changing anything: by the semantic tool and by text search. The sites text finds and the tool does not are the dynamic and unusual uses; read every one.
3. **Prove the two forms equivalent first.** When migrating from an old API to a new one, read both implementations and differential-test old against new on edge inputs (null, empty, negative, boundary dates, non-ASCII text) before moving a single caller. A migration faithfully applied between two APIs that differ at the edges is four hundred behavior changes.
4. **Dry run, and review by category.** Sample each variant. Look for matches that should not have matched and, from the census, sites that should have and did not.
5. **Make it idempotent and rerunnable.** A second run changes nothing. Then a moving main branch costs a rerun instead of a merge.
6. **Let old and new coexist.** Introduce the new form beside the old (parallel change), so the sweep can land in shards (per package, per owner) that each compile, pass and merge alone.
7. **Close the door.** Add a lint rule or a deprecation that fails on new uses of the old form, so the count cannot climb while the sweep runs. Remove the old form when the census reads zero.
8. **Leftovers by hand.** List the sites the tool could not transform, do each one, and record each as read.

Keep formatting out of it: run the project's formatter on touched files only, in the same commit. A formatter sweep is its own change.

## Evidence

The grade is `checked` only as far as the tool's guarantee reaches, and `run` for the rest. Show: the build and type check in every configuration; the full test suite; the exported-surface diff (`interfaces.md`); the census after, with zero old sites and the expected count of new ones; and a golden comparison of whatever the system produces.

## Where behavior changes unnoticed

- **Same name, different symbol.** A method called `get` on an unrelated type; a local that shadows the import.
- **Overloads and defaults.** A changed argument list selects another overload or picks up a default.
- **Argument order.** Reordering parameters reorders evaluation of the arguments at every call.
- **Edge semantics of the replacement.** Null handling, inclusive against exclusive bounds, a copy against a view, time zone, encoding, which exception is thrown.
- **Code this build does not compile.** `#ifdef` branches, build tags, `cfg` attributes, platform-specific files, optional features. Build every configuration, or list the ones that were not built.
- **Generated code.** Change the generator and regenerate; never the output.
- **Other languages inside strings.** SQL, shell, templates, JSON paths, and names used by reflection or configuration.
- **Macros.** A use produced by expansion has no site in the source to rewrite.
- **Comments, documentation and examples** that now describe an API that is gone.
- **Vendored copies** and forks with the same pattern, which must not be touched or must be handled separately.

## When designs compete

Argue for the design whose migration can be written as a program, and price each design by its census: sites, variants, and the share a tool can do. Concede when the sites differ in meaning as well as in text; then it is many small refactors, and a sweep would flatten distinctions that matter.

Sources: Winters, Manshreck and Wright, *Software Engineering at Google* (2020), chapter 22; Wright et al., "Large-Scale Automated Refactoring Using ClangMR" (ICSM, 2013); Wasserman, "Scalable, Example-Based Refactorings with Refaster" (2013); Padioleau et al., "Documenting and Automating Collateral Evolutions in Linux Device Drivers" (EuroSys, 2008); van Tonder and Le Goues, "Lightweight Multi-Language Syntax Transformation with Parser Parser Combinators" (PLDI, 2019).
