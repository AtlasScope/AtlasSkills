# Code with no tests, or that cannot be run

Code without proof is where refactoring is most needed and least safe. The answer is to build the proof, in stages, using only changes that are safe without it. Leaving such code alone is a last resort, taken per file with the reason written down, after the stages below were tried.

## Stage 1: make it run

Find out why it does not run here and remove that, before deciding anything is unverifiable.

- **Build and dependencies.** Read CI and the README for the real commands. Install what the lockfile pins. A missing toolchain is something to ask the user for once, with the exact command, not a reason to skip a quarter of the codebase.
- **Services.** Start throwaway instances of what the code talks to (a database, a queue, a cache) in containers or in-memory equivalents, seeded from the project's migrations and fixtures. Never point a test at a shared or production service; if the environment exports production credentials, unset them for every command.
- **Browsers and devices.** Install the project's own browser-test dependency, or use the simulator the project targets.
- **Hardware, licences, third-party APIs.** Record and replay: capture real request and response pairs once (with the user's go), strip secrets, and serve them back from a local stub.

Say plainly what could and could not be made to run, with the command and the error for each failure.

## Stage 2: changes that are safe without tests

These need the `checked` grade only, so they are available from the start, and their purpose is to open a seam for a test:

- transformations the language's refactoring tool performs and the compiler verifies: rename, extract method, extract variable, introduce parameter, move;
- **sprout**: write new behavior as a new, tested function or class and call it from one line in the old code;
- **wrap**: rename the old method, give a new method its old name, and have the new one call the old plus whatever is added;
- signature-preserving edits Feathers calls "lean on the compiler": change a declaration and follow the errors.

Change nothing else until a test stands on the result.

## Stage 3: find or make a seam

A seam is a place where behavior can be changed or observed without editing the code at that place. Every seam has an enabling point where the choice is made.

- **Object seam**: a dependency reached through a parameter, a constructor argument, an interface or an overridable method. Enabling point: where the object is created.
- **Link seam**: a dependency chosen by the build: a module path, an import map, a classpath, a linker symbol. Enabling point: build configuration.
- **Preprocessing or text seam**: macros, conditional compilation, templates. A last resort.

To create an object seam where there is none, the dependency-breaking moves, each small and mostly tool-performed:

- *parameterize constructor* or *parameterize method*: pass in what was created inside;
- *extract interface* over the collaborator and depend on that;
- *extract and override call* or *factory method*: move the awkward call into a method a test subclass replaces;
- *introduce instance delegator* for a static call; *replace global reference with getter*; *encapsulate global references* into one object;
- *break out method object*: turn a long method into a class whose fields were its locals, so pieces can be tested;
- *adapt parameter*: wrap a parameter type that is hard to construct;
- *subclass and override method* to null out an effect in a test;
- *pull up feature* or *push down dependency* to separate logic from the part that cannot be instantiated.

Put the seam at a **pinch point**: a narrow place through which the effects of a large region pass (a facade method, a serializer, a response builder). One characterization test at a pinch point covers everything behind it.

## Stage 4: pin behavior from the outside in

Start at the outermost boundary that will not move: the command line, the HTTP handler, the public function, the file written. Capture what it does for a wide set of inputs (`scripts/golden.mjs` for anything a command produces), then confirm the capture is repeatable. Work inward only where the outer capture cannot distinguish cases: add characterization tests at pinch points, one per branch, asserting what the code does today.

To find inputs for code nobody understands: read each condition and write an input for both outcomes; use real inputs from logs, fixtures or the user; add sensing output temporarily (a log line or a returned intermediate) to learn which branch ran, and remove it before the refactor starts. Check adequacy the usual way: break the code on purpose and see the new tests notice (`proof.md`).

## Stage 5: scratch refactoring, to understand

When the code is too tangled to see a design in, refactor it freely in a throwaway copy with no safety at all: extract, rename, inline, delete, until the shape is visible. Then discard every edit. What is kept is the understanding and the list of seams, never the code.

## What stays unverifiable

After the stages, some code may still have no proof: it runs only on hardware not present, against a service that cannot be recorded, or under a licence not available. For that code:

- only `checked` transformations are made, each listed;
- it is recorded as left with the specific reason and what would unlock it;
- the user is told the size of what was left as a share of the whole, so "everything" is never claimed for less.

Sources: Feathers, *Working Effectively with Legacy Code* (2004), for seams, pinch points, sprout and wrap, the dependency-breaking catalog and scratch refactoring; Fowler, *Refactoring* (2nd ed., 2018).
