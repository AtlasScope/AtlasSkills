# Boundaries: what lives together, and which way it depends

A module boundary is a bet about what will change together. This lens finds where the bets were wrong, by reading what actually changed together, and redraws them so a change stays inside one module and dependencies point from what changes often toward what changes rarely.

## Look for

- **Scatter.** `scripts/replay.mjs` shows changes that touched many folders. Read them: one decision implemented in several modules is the finding.
- **Cycles.** Strongly connected components in the import graph. Every module in a cycle must be understood, built and tested with all the others.
- **A folder per technical layer** (controllers, services, models, utils) where every feature edits one file in each.
- **Information leakage.** Two modules that both know a file format, a wire shape, an ordering rule or a default. Change one and the other breaks with no import between them.
- **Temporal decomposition.** Modules split by when things run (read, then parse, then write) when one piece of knowledge spans the steps.
- **Shallow modules and pass-throughs.** An interface nearly as large as the code behind it; methods that only forward.
- **Connascence that is strong and far apart.** In rising strength: agreement on a name, a type, a meaning (`0` means admin), a position (argument order), an algorithm (both sides hash the same way), execution order, timing, a value, identity. Strong forms belong inside one module.
- **Dependencies pointing the wrong way.** A stable, widely used module importing a volatile one. Instability is `Ce / (Ca + Ce)`, outgoing over total couplings; a dependency should run toward lower instability.
- **The utility everything imports**, and reach-ins: imports of another module's internal files.

## Moves, and what shows each is safe

- **Move code to the data and the decisions it uses.** Tool-performed where the language has one; then compile, run, and diff the exported surface. Grade `checked`, plus the text search for references a tool cannot see.
- **Break a cycle** by one of four means, chosen by what the cycle is: push the shared part down into a third module both depend on; invert one edge through an interface owned by the stable side; replace a call upward with an event or callback registered from above; or merge the modules, when the cycle shows they were one thing.
- **Regroup by secret.** Each module hides one decision likely to change (a format, a policy, a vendor, an algorithm). Splitting by feature often follows from this; splitting by layer rarely does.
- **Deepen.** Merge shallow modules, pull complexity down behind the interface, delete pass-throughs, and prefer one general method to several special ones.
- **Narrow the public surface.** Make internal what nothing outside uses, with an explicit export list. Safe only in a closed world: every consumer enumerated (`interfaces.md`).
- **Dissolve the utility module.** Move each function to its single user, or to the concept it belongs to. What remains with many users and no concept is a small library; name it for what it is.
- **A translating layer at an outside boundary**, so a vendor's or another team's model does not spread through this one.
- **Enforce the boundary** once drawn, with the language's own visibility (`internal` packages, `pub(crate)`, module systems, project references) or the project's lint rules, so it does not erode in the next change.

## Where behavior changes unnoticed

- **Initialization order.** Moving code between modules changes when top-level statements, static initializers and registrations run. Circular imports that worked by luck (a partially initialized module read late) can fail or silently yield `undefined`/`None`.
- **Module identity.** A module reachable by two paths is loaded twice, with two copies of its state and two distinct classes that fail `instanceof` and equality.
- **Names that carry paths.** Logger names, metric names, pickled and serialized class names, dependency-injection keys, plug-in registries, route tables, and test doubles patched by module path all embed the old location.
- **Side-effect imports and bundling.** An import kept only for its effect disappears when the importer moves; tree-shaking and code-splitting change what ships and when.
- **Visibility granted by location.** Package-private, `internal`, friend and same-file access change when a file moves.
- **Outside callers of internals.** Deep imports by other repositories survive no compiler check here.
- **Build and test discovery.** Targets, globs and naming conventions decide what is compiled and which tests run. Count tests executed before and after.

## When designs compete

Argue for the decomposition under which the replayed changes touch the fewest modules and cross the fewest boundaries. Bring the numbers: files and modules per change, cycles before and after, changes that cross a boundary. Concede when a regrouping scores no better on real changes than the current layout; a tidier tree that changes nothing about cost is churn.

Sources: Parnas, "On the Criteria to Be Used in Decomposing Systems into Modules" (CACM, 1972); Stevens, Myers and Constantine, "Structured Design" (IBM Systems Journal, 1974); Page-Jones, *What Every Programmer Should Know About Object-Oriented Design* (1995), for connascence; Martin, "Stability" (C++ Report, 1997); Lakos, *Large-Scale C++ Software Design* (1996), for levelization; Ousterhout, *A Philosophy of Software Design* (2nd ed., 2021); Evans, *Domain-Driven Design* (2003), for the anticorruption layer.
