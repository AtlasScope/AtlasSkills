# Domain: the code says what the product says

Requests for change arrive in the product's words: "let trials be extended", "refunds after thirty days need approval". A change is cheap when each of those words has one home in the code. This lens compares the two vocabularies, finds the concepts that are implemented everywhere and owned nowhere, and gives each a name and a place. The user often knows this subject better than anyone; ask them for the words.

## Look for

- **One concept, several names**: customer, user, account, client and member for the same thing.
- **One name, several meanings**: "order" to sales is a promise and to the warehouse a parcel. Sharing one class between them couples two teams' changes.
- **Rules far from their data**: a pricing rule in a controller, a template and a SQL report, each slightly different.
- **Nouns that name no concept**: Manager, Helper, Util, Processor, Handler, Data, Info, Service used as a suffix for "things about X".
- **Primitives standing in for domain values**: money as a float, a date range as two loose dates, a quantity without its unit.
- **Invariants that span objects and are enforced nowhere**, or by whichever caller remembers.
- **Magic literals that are policy**: `30`, `0.2`, `"gold"`.
- **The special-case list** from `design.md`: together those cases usually outline one unnamed concept (a grace period, a legacy plan, an internal account).
- **Comments that explain what a name should have said.**

## Build the glossary

One table, from the interface text, the documentation, the user's own words and the identifiers:

| Concept | The product's word | Names in the code | Where its rules live | Where its invariant is enforced |
|---|---|---|---|---|

Rows with several code names, several rule locations, or an empty last column are the work. Show the user this table; they will correct it faster than the code can.

## Moves, and what shows each is safe

- **Rename to the shared word.** Tool-performed inside the code (`checked`). Public names go by parallel change with the old name kept as an alias. Stored and wire names stay as they are and are mapped at the boundary.
- **Give a rule one home.** Extract it as a named function on the type that owns its data, then replace each copy, normalizing first (`abstraction.md`). Copies that disagree go to the user.
- **Value objects.** `Money` with its currency, `DateRange` with its inclusivity, `Quantity` with its unit: immutable, equal by value, with the operations that make sense and none that do not (money plus money, never money times money). Differential-test the arithmetic against the primitive code it replaces, to the last digit.
- **Name the implicit concept.** Turn the scattered special cases into one type or policy with a name from the glossary.
- **Draw the consistency boundary.** Decide what must change together in one transaction and give that cluster one entry point that enforces its invariants. Everything else is referred to by identifier.
- **Split a model that means two things.** Two types, one per meaning, with a translation where they meet. The apparent duplication is two concepts sharing a word.
- **Policy as data.** Replace magic literals with named constants or a table, in the module that owns the rule.
- **Announce, do not reach.** Where "when X happens, also do Y" is wired by X calling Y directly across modules, have X announce a named event that Y subscribes to. This changes ordering and failure coupling; see below.

## Where behavior changes unnoticed

- **Renames that escape the code.** Database columns, API fields, analytics event names, log messages, translation keys, routes, permission strings, feature-flag keys, e-mail templates.
- **Money.** Where rounding happens (per line or on the total), the rounding mode, the currency's minor unit, and float against decimal. Moving to a correct `Money` type changes results in the last digit, which is a behavior change however right it is. Preserve the old arithmetic exactly, report the difference, and let the user decide.
- **Equality.** A value object compares by value where two primitives or two references compared differently; it also hashes differently in sets and map keys.
- **Dates.** Inclusive against exclusive ends, the time zone a "day" is cut in, and month-end arithmetic, once two loose dates become a range.
- **When a rule runs.** A rule moved from read time to write time, or enforced at an entry point that used to skip it, rejects input that was accepted before.
- **Transaction scope.** A redrawn consistency boundary commits together what used to commit apart.
- **Events.** A direct call that became an event may run later, in another transaction, in another order, and fail independently.

## When designs compete

Argue for the structure in which each concept in the glossary has one owner, and test it on the replayed changes: each was requested in product words, so ask which module owns each word. Concede when the domain is thin (the code moves data between systems and holds few rules): a rich model there is ceremony.

Sources: Evans, *Domain-Driven Design* (2003), for the ubiquitous language, aggregates and bounded contexts; Vernon, *Implementing Domain-Driven Design* (2013); Fowler, *Patterns of Enterprise Application Architecture* (2002), for Value Object, Money and Special Case; Cunningham, "The CHECKS Pattern Language of Information Integrity" (1994), for Whole Value; Wlaschin, *Domain Modeling Made Functional* (2018).
