# Choosing the design

The proof says how far a refactor may go. This file is about where it should go. The default is ambitious: find the structure this code would have had if today's requirements had been known from the start, then go as far toward it as the proof allows. Tidying is what is left when that is unreachable, not where the work begins.

## What "best" means

Not elegance, and not a pattern applied. A structure is better when:

1. **The next changes are cheaper.** A real change lands in fewer places, and the places are next to each other. This is measured, below.
2. **Reasoning is local.** A reader can know what a piece does from the piece and the interfaces it names, without reading its callers, its siblings or its history.
3. **The state space is smaller.** Fewer combinations of values are representable; the ones that remain all mean something. Each impossible state that becomes unrepresentable is a class of bug and a class of check removed.
4. **Interfaces are narrower than what they hide.** A module asks little of its users relative to what it does for them (depth). Interface here includes order of calls, failure modes, cost and shared state, not only names and types.
5. **Dependencies point toward what changes less**, and form no cycles.
6. **Nothing is there without a reason.** No layer that only forwards, no interface with one implementation and no second in sight, no option nobody sets, no code nothing reaches.

When these pull against each other, the first wins. A design that reads beautifully and makes real changes no cheaper is decoration.

## Read the forces

Before proposing anything, find out what this code has actually had to do.

- **Past changes.** `scripts/replay.mjs <paths>` lists the changes that were most scattered and the outside files that changed along with these. Read the three or four worst: what did the author have to know, and where did it live? Those are the costs the structure imposes.
- **Changes that are coming.** Ask the user what they expect to change next, or read it from open issues and recent work. A design is judged against real changes, past and expected, never against imagined flexibility.
- **Special cases.** List every `if` for one value, parameter for one caller, swallowed error, retry, sleep, disabled test and comment that says "hack" or "temporary". Each is a requirement the design never accounted for. Together they outline the missing concept.
- **Invariants.** What must always be true of this data, and where is each one enforced today? An invariant checked in five places, or in none, is the strongest signal on the page.
- **Vocabulary.** The words the product uses against the words the code uses. A concept with no name in the code is implemented everywhere and owned nowhere.
- **The best existing code.** Find the parts of this codebase that are easy to change and take conventions from them, not from outside taste. A target that looks like the codebase's own best work will be followed; one that looks imported will rot.

## Convene the specialists

Each specialist in `specialists/` is a lens with its own diagnosis and its own moves. Pick the ones the forces point at (the table in `SKILL.md`), usually two to four, and the file for the language. A lens that finds nothing says so in a line and drops out.

A specialist is a seat at the table, not background reading. Where the harness has subagents, seat each one as a fresh agent: its brief is the code, the list of replayed changes and the one specialist file it argues from, and it hands back the proposal below. An agent that has to reshape a unit against a clock will skip a reference it was told it may read; an agent whose whole job is to argue one lens reads it. Without subagents, read one specialist, write its proposal, and only then open the next.

Each convened specialist writes a **proposal**, short and concrete:

- the shape it would give this code, with one before-and-after from this code, not a generic example;
- the moves that get there, in order;
- what it buys, stated against the listed past and expected changes: which of them now land in one place;
- what it costs: migration size, new concepts a reader must learn, risk;
- the proof each move needs and whether that proof is available here.

## Compete

For any unit that is central (a hotspot, a module many others depend on, the subject of the request) do not build the first design that comes to mind. Produce at least two proposals that differ in kind, not in detail: split by lifecycle against split by responsibility; a state machine against a pipeline of pure transformations; invariants in types against invariants behind one constructor; a deeper module against two shallower ones. Where the harness has subagents, give each proposal to a separate fresh agent so they do not converge; otherwise write them one after another and deliberately start the second from a different lens.

**Judge them by replay, not by taste.** Take the listed past changes plus the expected ones, five to ten in all. For each design and each change, work out by reading where that change would land: how many files and how many modules it touches, and whether those are adjacent. Then compare:

| Measure | Read it as |
|---|---|
| Places touched per replayed change | The main score. Lower wins |
| Changes that cross a module boundary | Each is a boundary in the wrong place |
| Representable invalid states | Count them before and after |
| Interface width against what it hides | A wider interface must hide proportionally more |
| New concepts a reader must learn | A cost. It is repaid only if the concept names something that was already there, unnamed |
| Surplus | Anything that exists for a change nobody listed |
| Migration | Steps, callers moved, time at risk with two forms alive |
| Proof | Whether each move can reach the `run` or `checked` grade here |

The judge is not an author. Where there are subagents, a fresh one receives the proposals without their authors' reasoning and with the list of changes, and returns the scores and the one it would build. Without subagents, score them yourself and write the scores down before choosing.

The winner usually absorbs the loser's best move. Take it. If two designs score alike, build the one with the cheaper migration and the stronger proof. If none beats the code as it is on the replayed changes, the honest finding is that this code's structure is not what makes change expensive; say so, and look at the special-case list again.

Do not compete over what cannot matter: a leaf utility, a mechanical rename, a unit the forces say nothing about. One specialist's proposal, or none, is enough there.

## The surplus test

Ambition is not abstraction. After choosing, strike anything that fails these:

- An interface or base type with one implementation is justified only by a seam a test or a second caller uses today.
- A generic parameter, option or hook is justified only by two present uses that differ.
- A layer is justified only if it hides a decision; one that forwards with the same shape is deleted.
- Code that looks alike and changes for different reasons stays apart. Removing duplication by coupling two things that evolve separately is a loss.
- A name that needs a comment to explain what it holds is the wrong name or the wrong concept.

Prefer, in this order: delete; merge two things that are one; give a hidden rule a name and a home; move an invariant to where it is enforced once; split what changes for two reasons; add an abstraction.

## Write the target

Put the chosen design in one short document before reshaping: the rules every part will meet (layout, naming, where effects live, how errors travel, which way dependencies point, what is public), the one worked before-and-after, the replay scores that chose it, and what was considered and rejected with the reason. In a campaign this is the document every worker reads (`campaign.md`), and it is piloted on three unlike units before the rest begin. In one sitting it is a paragraph, but it is still written first: a target decided while editing drifts with every file.

Sources: Parnas, "On the Criteria to Be Used in Decomposing Systems into Modules" (CACM, 1972); Ousterhout, *A Philosophy of Software Design* (2nd ed., 2021), for depth and for designing it twice; Page-Jones, *What Every Programmer Should Know About Object-Oriented Design* (1995), for connascence; Martin, "Stability" (C++ Report, 1997); Tornhill, *Your Code as a Crime Scene* (2nd ed., 2024), and Zimmermann et al., "Mining Version Histories to Guide Software Changes" (ICSE, 2004), for reading cost from history; Metz, "The Wrong Abstraction" (2016); Brooks, "No Silver Bullet" (IEEE Computer, 1987), for essential against accidental complexity.
