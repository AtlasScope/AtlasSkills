# Restructuring

Use this for "clean this up", "this codebase fights every change", "where should we refactor", and for finding the few fixes worth making across a whole codebase. `change-impact.md` covers a single change that crosses a boundary; this covers changing the boundaries themselves. When they want every unit refactored, not the few places where it pays, name `/refactor` in one line; it is its own command.

## The one question

For any two pieces of code: **should these change together?** Structure is good when the answer the code gives matches the answer the product gives. There are three ways for it to be wrong.

**Hidden links.** Pieces that must change together, where nothing shows it.
- A rule or a value written in more than one place.
- A module that relies on a global, a file or an environment set up by another.
- One feature spread across folders by technical layer, so a single change visits all of them.
- An order of calls, or a convention, that callers have to know.

**Needless links.** Pieces tied together that change for different reasons.
- Callers that reach into internals.
- Steady code importing something that changes often, so it is dragged along.
- A general function with a parameter only one caller understands.
- A module whose interface is as complicated as what it hides, so every internal change leaks.

**Surplus.** Pieces with no reason of their own to change.
- A wrapper that only forwards.
- An extension point or option for something that has never varied.
- Code nothing uses.

Also list every **special case**: an `if` for one value, a parameter for one caller, a swallowed error, a retry or sleep, a disabled test. Each is a requirement the design never accounted for. Together they show what the design needs to be.

## Words for what you find

- **Module:** anything with an inside and an outside: a function, a class, a file, a package, a service.
- **Interface:** what the rest of the code has to get right to use a module: its names and types, and also the order of calls, how it fails, what it costs and what shared state it touches.
- **Depth:** how much a module does for how little its interface asks. A deep module hides a hard decision behind a small interface. A shallow one makes the caller learn almost as much as it saves.
- **Secret:** the design decision a module hides (a file format, a vendor, an algorithm). One secret, one module. A decision known in two places is a hidden link.
- **Seam:** a place where behavior can be swapped or observed without editing the code around it. Tests need them; put one where something outside your control is called.
- **Volatility:** how often something changes. Dependencies should point from what changes often to what changes rarely.

## Finding where it pays

Do not start from what looks ugly. A tangled file nobody touches costs nothing. Start from where change actually happens.

1. **Survey.** `scripts/survey.mjs` ranks the repository by evidence: files that change often and are intricate (hotspots), pairs that change together with no visible connection (hidden links, measured), import cycles, foundations that many files depend on and that still change often, pass-through modules, duplicated definitions. Its "Where to look first" list is the starting agenda. Open the anchors; the survey points, it does not decide.
2. **Follow one real change.** Take a recent change that was painful, or one that is coming, and trace it with `structure.mjs` and `history.mjs`: every place it touched and every fact a person had to hold in their head to make it. That list is the cost the structure imposes.
3. **Check what each copy does today.** Where one rule lives in several places, read every copy and every caller and compare what each gives for the same input. Copies that should agree and do not are damage already in the product (a message quoting an old rate, a total that leaves out an adjustment the invoice applied), and they are the strongest case for the fix. Report each with its anchor, and ask which copy is right before anyone changes one.
4. **Write the problems down**, one line each with its anchor, before proposing anything. A defect seen on the way that is outside the question gets one line under "noticed, not chased".

## Redesigning

Work out the fixes as if the system had known today's requirements from the start. Look for one change that removes several problems at once; it often looks like none of them. Group the problems under the fix that answers them. Do not fix special cases one at a time: find what the design is missing that made them necessary.

Test each proposed fix against the one question: afterwards, do the pieces that change together sit together, are the pieces that do not left untied, and does everything depend on something steadier than itself? A fix that only moves code and fails this is churn.

Prefer, in this order: deleting; merging two things that are really one; giving a hidden link a name and a home; splitting what changes for two reasons; adding an abstraction. Keep the thin adapter that isolates a vendor, a permission check or a seam, and keep similar-looking code apart when it means different things.

## Doing it

- **Agree the scope first.** A whole-codebase pass, or a rewrite of a module, is the person's decision. Show the grouped list and what each fix buys in plain words, and get a yes. Offer two optional extras and do only the ones chosen: removing comments that merely restate the code (keep any that record something outside it), and removing tests that could not fail or that only repeat the implementation (done last, because tests are the safety net).
- **Behavior stays identical** unless they asked otherwise. Run the checks before you start. If there are too few, pin behavior first (`test-first.md`, characterization tests). Use `case.mjs` with the old revision as baseline wherever the change touches what a command writes or prints.
- **Small reversible steps**, each one green, each one a commit when commits are allowed. Move, then change; never both in one step.
- **A fix too large for that** (a boundary many callers cross, code with no checks to lean on, a design worth weighing against another) is `/refactor`'s work. Say so in one line and leave it for them to type.
- **Rerun the survey and the import graph** as you go. Cycles should fall, and the painful change from step 2 should now touch fewer places. That is the measure, not lines removed.

Done means: the change you followed lands in one place; few special cases remain and each has a stated reason; nothing imports something more volatile than itself; behavior is shown unchanged.

## Reporting a survey without a refactor

When they asked only where to look: three to seven candidates, each with what the evidence is, what it costs today in terms they would recognise ("every pricing change touches four files"), the kind of fix, and how big it is. Recommend one to start with and say why. On the AtlasScope page each candidate is a step they can start.

Sources: Parnas, "On the Criteria to Be Used in Decomposing Systems into Modules" (CACM, 1972), for hiding one decision per module; Ousterhout, *A Philosophy of Software Design* (2nd ed., 2021), for depth; Feathers, *Working Effectively with Legacy Code* (2004), for seams; Martin, "Stability" (C++ Report, 1997), for depending in the direction of stability; Tornhill, *Your Code as a Crime Scene* (2nd ed., 2024), for hotspots; Nagappan and Ball, "Use of Relative Code Churn Measures to Predict System Defect Density" (ICSE, 2005); Zimmermann et al., "Mining Version Histories to Guide Software Changes" (ICSE, 2004); Hindle, Godfrey and Holt, "Reading Beside the Lines: Indentation as a Proxy for Complexity Metrics" (ICPC, 2008).
