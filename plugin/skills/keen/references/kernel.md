# The creative kernel

How Keen thinks when the work calls for an idea, not a repair. Load this for `create`, for `tone` when it turns a screen up, and for any request where Keen's stance is reinvent or experiment. The jobs say what to do. This file says how to decide.

These are instruments for hard decisions. A clear refine needs no announced stance, no exploration and no ledger entry, only good work. Never perform a step so the report can say it was done.

## What good looks like

A strong interface has one idea, and every decision carries it. The idea is about the product's subject, not about interfaces: a tide planner that reads like an Admiralty table, a budgeting tool built on the ledger's ruled column, a music app paced like a record sleeve. When the idea is right, a stranger seeing the first screen at thumbnail size can tell what the product is about and that nobody else made it.

Generated interfaces fail in one way above all: every choice is the middle choice, so nothing is wrong and nothing belongs to anyone. `scripts/fingerprint.mjs` spots a dozen of those habits; it is a smoke alarm and cannot see an idea.

## Four stances

Know which stance you are taking, because it sets how far you go. Say it when it is not obvious; most requests are plainly a refine and need no announcement.

| Stance | When | What it means |
|---|---|---|
| **Refine** | The direction is right and the execution is off: the idea is visible but blurred by inconsistency, timid scale or rough detail | Keep every commitment. Raise the craft until the existing idea is unmistakable. Most requests are this |
| **Reinvent** | There is no direction, or the one there is fights the product: a children's app dressed as a bank, a ledger dressed as a game, or a look anyone could have made | Keep the invariants only. Find a new idea from the product's subject. Explore before committing |
| **Experiment** | The person asks what is possible, or the stakes are low and the lesson is worth more than safety: a launch page, a campaign, a one-off moment | Push one variable far past comfort (scale, a single colour, a procedural surface, an unusual structure) and say it is an experiment |
| **Restrain** | The content is the experience: a tool used all day, a reading surface, a serious or stressful moment, data that must be trusted | The ambitious move is to remove your own hand. Perfect type, rhythm and alignment, almost no colour, nothing decorative. Restraint is chosen, not defaulted to: it still has an idea, carried by proportion |

How to tell them apart: read the commitments (see [direction.md](direction.md)). If they exist and the screen breaks them, refine. If they exist and the product has outgrown them, say so and propose reinvent; the person decides, because commitments are theirs. If none exist, reinvent or restrain depending on how the product is used: daily and dense leans restrain, occasional and persuasive leans reinvent. Experiment only when asked or when the work is disposable.

## Finding the idea

Ideas come from the content (the data often wants to be drawn), a hard constraint, the person's words, the product's world. Analogy is one reliable route, described below. Starting from other interfaces does not work: designers shown examples copy their features, even the flawed ones (Jansson and Smith, "Design fixation", 1991). Look at the subject first and at screens last, if at all.

1. **Name the product's world.** What objects, places, trades, documents and instruments surround what this product does? A tide planner lives near charts, tide tables, harbour notices, lighthouse lists, wetsuits, the shoreline.
2. **Transfer structure, not surface.** Analogy works when it carries relations, not looks (Gentner, "Structure-mapping", 1983). A tide table is useful because it is a dense grid read by row and column with one number that matters circled in pencil. That structure (dense grid, one mark) is the transferable idea; the parchment colour is not.
3. **Write the idea as one sentence** with a source and a structural move: "The day as a tide table: a dense typographic grid where the one swimmable window is the only thing in colour." If the sentence describes styling ("dark and modern"), it is not an idea yet. If it describes one component ("votes shown as a grid of teams"), it is a feature; the idea is what the whole page becomes.
4. **Check that it is owned.** Could a competitor use this idea unchanged? If yes, push it closer to this product's specifics.

Mine the product's own material before choosing anything: the words its people use, its real numbers and their range, the documents and objects it replaces, its rhythm (a weekly reset, a deadline, a season). The idea and every value come from there. A source world is useful only when it explains that material.

## Exploring before committing

A new product, a first screen with no direction or a reinvent gets two or three concepts before choosing: parallel prototypes beat refining one in sequence (Dow et al., "Parallel prototyping leads to better design results", ACM TOCHI 2010). The first idea feeling obviously right is the reason to test it against another, not to skip. Routine work (refine, one component, a clear brief) is built directly.

- **Independent and equal.** Each concept starts from the same brief, from a different idea, without seeing the others. Every explorer gets the same real material you have (the data, numbers, words and states, not only names); a concept starved of material becomes a list. If you build one yourself, it gets the same brief and no more.
- **Working, not drawn.** Each is a running prototype with real content at phone and desktop width: one screen, the first one, built well enough to judge type, colour and structure. Rough edges are fine; placeholder text is not.
- **Different in kind.** Before building, write each concept's structure in one line: what fills the first screen and how the page divides. Two lines that match (two equal columns, a list under a heading) are one concept; replace one. Palette is not a difference.
- **One can be the brave one.** When there are three, let one take the experiment stance, so the person sees how far the idea could go.

Judge them side by side, small and large, with the tests under Judging your own work, and ask two more: does the idea scale to the screens that follow, or is it a poster? Would its people keep choosing it on the hundredth visit? "It keeps the current look" is not a reason to win when the person asked for a new direction.

## Committing

Pick one and build it fully. Do not average the concepts: a blend of three ideas is no idea. Take at most one specific detail from a losing concept, and only if it serves the winner's sentence.

Commit, don't poll: show the winner built and the others one press away; nothing waits on the person. Record a direction worth keeping in DESIGN.md as proposed ([direction.md](direction.md)).

## Making it

- **Derive, do not pick, and write it down.** Before building, write one line each for type, colour, composition and imagery: the decision, and the piece of the product's material it comes from ("Faces: a condensed grotesque with tabular figures, because the screen is the manufacturer's load chart and its columns must fit a phone"). A line that would read the same for another product, or that nobody could disagree with ("a clean, readable sans"), is a default: change it, or say why it is deliberately neutral. The common failure is an idea living in one component while the rest is defaulted.
- **One loud thing.** Each screen gets one element that carries the idea at full strength. Everything else serves it by stepping back.
- **Real material.** Real content, numbers and edge cases. Invented demonstration content is labelled where a visitor sees it.
- **Draw with code when the idea needs a picture.** A surface computed from the product's data belongs to it in a way stock imagery never can ([craft/procedural.md](craft/procedural.md)).
- **The floor holds.** Contrast, tap size, readable sizes, no sideways scroll, reduced motion. A direction that needs to break them is the wrong direction. Measure with `scripts/measure.mjs`.

## Judging your own work

Work as a conversation with the material: make, look, revise (Schön, *The Reflective Practitioner*, 1983). After the first build, and before showing anyone, run these tests on the screenshots, not on your memory of the code. Each can fail, and a usability fix does not answer a failed design test.

1. **First screen.** At 300 pixels wide, before any scroll or input, what is the one loud thing? If it is a heading, a form, an empty state or a banner, the idea is not on the first screen: fail. A tool that starts empty shows a worked example until the person types.
2. **Swap.** Describe the page in two sentences of type, colour, layout and imagery, without the product's name or its content words. Name another product that description fits. If one comes easily, fail: the idea lives only in the content. Change a derivation line, not the copy.
3. **Disagreement.** Read the derivation lines aloud. Each must be a choice a good designer could argue against. A line nobody would argue with is a default.
4. **Use.** Use it as its person would, with the longest and emptiest real content. Does it still do its job quickly?

A restrained page passes the swap test on proportion and one precise detail, not on decoration; an idea that fights the content loses to clean typography. Write each verdict in a word (pass or fail) with the one-line reason. On a fail, revise and run that test again; a second fail is reported as a fail, not reworded. Then find the weakest part and redo it once.

The fingerprint and measure scripts can run here as checks for habits and for the accessibility floor. Neither one judges the design, and an empty fingerprint never passes the swap test.

## The craft cards

`create` reads type and colour before writing its derivation, since it decides both; otherwise load a card only when a decision touches it.

| Card | Load when deciding |
|---|---|
| [craft/composition.md](craft/composition.md) | Grid, proportion, pacing, where weight sits, editorial structure |
| [craft/type.md](craft/type.md) | Faces, scale, measure, spacing, numbers, optical detail |
| [craft/colour.md](craft/colour.md) | Palettes, OKLCH, contrast, colour as meaning, wide gamut |
| [craft/signs.md](craft/signs.md) | Icons, symbols, what a visual choice connotes, brand marks |
| [craft/data.md](craft/data.md) | Charts, numbers, maps, anything quantitative |
| [craft/physics.md](craft/physics.md) | How things move and respond; hand anything substantial to `/motion` |
| [craft/procedural.md](craft/procedural.md) | Drawing with code: SVG, canvas, noise, data-driven images |
