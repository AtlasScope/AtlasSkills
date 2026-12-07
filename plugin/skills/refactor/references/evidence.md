# Evidence that behavior did not change

Whether two programs behave the same cannot be proven in general, so every claim here is partial. The evidence covers the surface you stated and the inputs you ran. The work is to know how partial it is, close the gaps that matter for the move in hand, and report the rest. Look things up here when you need them; none of it is a sequence to complete.

## What each kind of evidence can see

- **Run.** Old and new executed on the same inputs and compared. The strongest kind. It sees only the inputs used and the outputs compared.
- **Checked.** A compiler, type checker or refactoring tool carried out or accepted the change. It sees every static use. It does not see names built from strings, reflection, serialization by field name, registration by convention, a rename that starts or stops shadowing another name, overloads that now resolve differently, or an argument that is now evaluated at a different moment.
- **Read.** Argued from the code. Sound when the argument is local and every premise is on the page.
- **Nothing.** Do not make that move yet. Build the evidence, or take another move and say why.

Report by kind: what was run, what a tool checked, what was only read.

## Building a comparison

- **The existing tests, held still.** They count for the code they exercise and the things they assert. Find out which those are by planting faults (below).
- **Tests that record today's behavior**, right or wrong, at the outermost boundary that will not move: the command line, the handler, the public function, the file written. Take inputs from the branches: both outcomes of each condition, each boundary on both sides, each error, and invalid input, since error paths are where a restructuring drifts. Name them for what they pin. See them pass on the old code before any structure changes.
- **A capture of what commands produce** (`scripts/golden.mjs`, below) for wide output: reports, generated files, CLI sessions.
- **Old beside new.** Keep the old implementation callable (a copy under a private name, or the starting commit in a second checkout), feed both the same generated inputs, and compare everything on the surface, including which error is raised. Remove the copy at the end.
- **A record of effects** when the move separates decisions from effects or reorders work: log each effect where it leaves the code, with its arguments, in order, on old and new, and compare the two logs. A shim earlier on `PATH` records subprocess calls without touching the code. A local stub records requests. The files written and a query log record the rest.
- **Relations between runs**, where no expected answer is known: decoding what was encoded returns the original; applying twice equals applying once; reordering input lines reorders output lines and changes nothing else; totals before and after a split agree.
- **The exported surface, compared mechanically** where the language allows: public names and signatures before and after (a declaration diff, `go doc`, `cargo public-api`, a reflection dump). A name that disappeared without a decision behind it is a finding.

Fix nondeterminism at its source where you can (freeze the clock, seed the random numbers, set the locale and time zone, sort what has no order). Scrubbing a timestamp from output is fine. Scrubbing anything the move could change is not.

## Can the check fail?

In a scratch copy, make one small fault at a time in the code about to move and run the checks. Choose faults the move itself could cause:

- a boundary shifted by one, `<` for `<=`, a condition negated or dropped;
- two effects swapped, a call deleted, an early return removed;
- a default changed, an error's type or text changed, null for empty;
- a tie order reversed, a rounding moved across a sum.

A fault that survives marks behavior nothing pins. Pin it before the code around it moves, or say that it is unpinned. Use the project's mutation tool when it has one, limited to the files in play. Coverage shows which lines ran, and says nothing about whether a wrong result would be noticed.

## Tests that stand in the way

Tests that call internal helpers, assert which function ran, or mock the code being reshaped will fail on any real restructuring, and editing them together with the code leaves nothing to compare against. Take the two changes apart:

1. With the code untouched, write tests at the boundary that assert the same inputs and expected values. See them pass.
2. Plant the faults the old tests would have caught. See the new tests catch them.
3. Retire or re-point the old tests, as a commit that changes no code.
4. Move the code under the new tests, as commits that change no test.

Reshaping test helpers and fixtures follows the same rule: the assertions stay, the commit touches no code, and the suite reports the same number of tests run, passed and skipped. A count that drops means tests stopped being discovered.

## Code with no tests, or that will not run

Leaving such code alone is the last resort, taken file by file with the reason written down.

1. **Make it run.** Read CI and the README for the real commands. Start throwaway instances of what the code talks to (a database, a queue) from the project's own migrations and fixtures. Never point a check at a shared or production service; if the shell exports production credentials, unset them for every command. Record-and-replay stands in for hardware and third-party APIs. Say what could not be made to run, with the command and the error.
2. **Open a seam with tool-checked moves only**: rename, extract, introduce a parameter, pass in what was created inside. Change nothing else until a test stands on the result.
3. **Pin from the outside in.** One test at a narrow place that everything behind it flows through (a facade method, a serializer, a response builder) covers a large region.
4. **To understand tangled code**, reshape it freely in a throwaway copy until the structure shows, then discard every edit. Keep what you learned and none of the edits.

What still cannot be run gets tool-checked moves only, each listed, and the report says how much of the whole that is.

## What each kind of move breaks without a test noticing

Read the entries for the moves you are making, and the whole list before the final review.

**Extracting, inlining, reordering.** An argument or condition is now evaluated earlier, later or always: `a() && b()` rewritten so `b` runs first. A side effect inside a short-circuit or a conditional branch now happens on both paths, or neither. A value is read before a mutation that used to come first. A closure captures a loop variable. An exception is raised at a different moment, and a cleanup no longer runs on one path.

**Separating decisions from effects.** A lazy or conditional effect was hoisted, so it runs more often, costs more or reaches the network when it did not before; pass the question in instead. Output that accumulated in the order effects interleaved (findings, log lines, warnings) comes out in phase order. After "decide, then act", a failure leaves a different set of effects done than before. A generator, stream or query is materialized, or consumed twice. A transaction now spans more or less.

**Merging things that look the same.** They were never the same: one rounds per item and the other on the total, one validates before it authorizes and the other after, one treats empty as missing, their error texts differ, their tie orders differ. Run both copies on the same inputs before merging. Where they disagree, each difference is behavior, and which one is right is the user's call.

**Giving a rule one owner.** Callers relied on when the check ran: which of two failures is reported first, whether a default was applied before or after validation, whether the clock was read once or twice. Per-route or per-caller variations (one path takes no key, one answers 404 where the others answer 403, one touches state before checking) disappear into the common path.

**Replacing flags and nullable fields with a state.** Combinations the code called impossible occurred and were tolerated. Events ignored in some states now raise, or the reverse. Intermediate states an observer could see are gone. The stored or serialized shape changed. Equality and hashing of the new value differ. A phase flag that flipped partway through, or an environment built incrementally where later entries see only earlier ones, is precomputed and now answers differently.

**Collapsing a layer or a wrapper.** The wrapper did something after all: translated an error, applied a default, retried, cached, logged, normalized, checked a permission. Callers matched on its error type or parsed its message.

**Moving or renaming files, modules and exports.** Import side effects and initialization order. Registration that happens by being imported. Circular imports that now resolve at a different moment. References by string: routes, dependency injection, serialized type names, configuration, templates. Package entry points and published paths. Tests discovered by file name; snapshots keyed by path or test name; anything patched by import path. Lazy loading and bundle boundaries.

**Deleting what looks unused.** Unused by import is not unused: dynamic references, scheduled jobs, feature flags, callers in another language or repository, documentation people follow. `git log -S` on the name says why it exists.

**Code whose text is data.** A function whose source is serialized (`fn.toString()`), source shipped inside a page or a template, a file copied into several places that must stay identical, generated code and its generator. Editing the text changes the output.

**Changing a representation.** A value now shared that used to be copied, mutated by one caller and seen by the next. Reference equality against structural. Reliance on insertion order, on a stable sort, on the order a directory or a query returns. Integer against float, association of floating-point sums, truncation against floor. Locale-dependent case and collation, Unicode normalization, a trailing newline. Local time against UTC.

**Async and concurrent code.** An `await` added or removed changes interleaving. A synchronous throw becomes a rejected promise. A lock is held longer or released sooner. Cancellation and event order change. Sequential tests cannot show any of this: state the invariant and use a race detector, a stress run or a deterministic scheduler.

**Performance a caller depends on.** A tidy accessor that issues a query per item. A memoized value now recomputed. A linear pass that became quadratic. Allocation in a hot path. Where there is a time or memory budget, measure before and after at more than one size.

**Reshaping tests.** A case dropped when a table was merged. An assertion weakened to fit a helper. A shared fixture mutated across tests. A helper that swallows a failure. A file the runner no longer discovers.

Each language adds its own. Check the ones your move touches: truthiness, `this` binding and module evaluation order in JavaScript; mutable default arguments, import-time side effects and patching by import path in Python; nil interfaces and loop-variable capture in Go; drop order and trait resolution in Rust; proxies and reflection in the JVM and .NET, and deferred queries in LINQ; actor hops and view identity in Swift; object lifetime, ABI and undefined behavior in C and C++; three-valued logic and implicit ordering in SQL.

## The final review

Give a fresh reader what is fixed and the full diff against the starting commit, without your reasoning, and ask for one thing: a difference a caller could observe. Tell it to skip style and to use the list above. With no fresh reader, make it a separate pass of your own: for each move in the diff, find its entry above, name the difference a caller could most plausibly observe, and say how you ruled it out. Then rerun all the evidence against the starting commit, not the previous step, because small differences add up.

## Judging a change someone already made (`/refactor prove`)

Nothing in the user's checkout is edited. Work in a throwaway worktree or copy, and keep any cases file and its baseline there or outside the repository.

1. Find the true base (`git merge-base`) and read the whole diff. State what is fixed.
2. Look at how the checks moved. List every test added, edited, deleted or newly skipped, every expectation or snapshot that changed, and every commit that changed code and its tests together. Tests that changed with the code are not evidence for that code.
3. Run the base's tests against the new code where they still apply: in a scratch copy of the new tree, restore the test files from the base and run them. Where the change moved or renamed modules, re-point the base tests' imports and change nothing else, and list each test you re-pointed. Report which pass, which fail, and which can no longer run and why.
4. Compare the exported surface, and what the commands produce, between the base and the change (`scripts/golden.mjs` with `--rev <base>`).
5. Read the diff against the list above.

Report per part of the change: shown the same (and by what), different (with the input that shows it), or not shown. "The tests pass" is not a verdict.

## `golden.mjs`

For behavior that shows in what commands print, exit with and write. Write the cases, capture them at the starting commit, and check as often as you like.

```json
{
  "setup": "npm run build",
  "copy": ["node_modules"],
  "scrub": [["\\d+ ms", "<time>"]],
  "cases": [
    { "name": "report", "run": "node cli.js report data/sample.csv", "files": ["out"] },
    { "name": "missing input", "run": "node cli.js report nowhere.csv" },
    { "name": "from stdin", "run": "node parse.js -", "cwd": "tools", "stdin": "a,b\n1,2\n", "env": { "MODE": "strict" }, "timeout": 60 }
  ]
}
```

Only `cases`, and each case's `name` and `run`, are required. `setup` runs once per capture or check, before the cases. `copy` brings in folders Git ignores, such as installed dependencies, so nothing is reinstalled; when the refactor changes the dependencies themselves, install in `setup` instead, because `copy` gives the starting commit today's folder. `files` lists what a case writes, compared by content. `scrub` replaces a pattern in output before comparing.

- `node <skill-dir>/scripts/golden.mjs capture cases.json --rev <starting commit>` runs every case twice in a private copy of that commit and stores the result beside the cases file, as `cases.golden.json`. A case whose two runs differ is refused: pin the clock, the seed or the order in the command, or scrub the part that varies.
- `node <skill-dir>/scripts/golden.mjs check cases.json` runs the same cases on the working tree as it is now, uncommitted edits and new files included. Exit 0: all the same. 1: something differs, with the case and the first differing line. 2: no valid comparison was made (a command could not run, a timeout, a changed case). 3: nothing captured yet. `--rev <commit>` checks a commit instead of the working tree, and `--only <name>` one case. The first line of the report names the checkout and whether the working tree or a commit was tested; read it, because a check run from the wrong checkout passes.

A baseline is never overwritten. Add a case later with `capture --only <name>`, which captures it at the same starting commit. To change a captured case or the setup, start a new cases file and keep the old one: an expectation edited after the code moved is not evidence.

What it cannot see: anything the cases do not exercise, effects that leave no output and no listed file (a request, a query, a subprocess), timing and concurrency. Choose cases as you would choose test inputs: each branch, each error, each boundary, and input that is malformed. A case that exits nonzero at capture is recorded as today's behavior, and both capture and check say so: when it fails because a dependency is missing from the copy, the check compares one failure with another and passes whatever the code does. Fix the case.

Every case starts from the same prepared copy; what one case writes there is put back before the next, and background processes it leaves are stopped. The environment is small: `PATH`, the home folder, variables that name a location, and a private temp folder. A variable whose name looks like a credential is not passed, so a case that needs a dummy value sets it inside `run`. It is not a sandbox. Commands run with your permissions, your home folder and your network, so list only commands you have read, and nothing that reaches a shared or production service.
