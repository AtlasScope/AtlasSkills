# create

Turns a product idea, a new screen or a tired one into an original creative direction and a built, working result. This is the job for "make me something", not "fix this".

Aggressive. Builds or edits the screen, and records the direction in DESIGN.md as proposed. Read [../references/kernel.md](../references/kernel.md) before starting.

## The idea

Keen's other jobs make a screen better on its own terms. Create decides what the terms are. It finds an idea in the product's own world, commits to it, and carries it through type, colour, structure and any picture, so the result could not belong to another product. It is also the job that knows when the right idea is a quiet one.

## When it applies

- A product or screen that does not exist yet, described in a sentence or a brief.
- A screen that works but has no point of view, where `tone` would only turn up the volume on nothing.
- A request for a direction, a concept, a launch page, a redesign.

If the person needs a plan before anything is built (several screens, unclear content, no agreement on who it is for), `shape` comes first. If the screen has a direction and only the execution is off, the stance is refine and the right job may be `distill`, `type` or `colour`; say so in one line and run that job instead.

## Steps

1. **Read the direction.** Know what is fixed and what is open in the project: invariants, commitments, history and opportunities ([../references/direction.md](../references/direction.md)). This is for your judgment; write nothing out unless something would be undone. Look at the existing screens if there are any. With no PRODUCT.md, work out who the product is for and what it must never do from the request, and list both in the report as assumed (PRODUCT.md is `document`'s to write); do not stop for `document` unless the request gives nothing to go on.
2. **Choose the stance** (refine, reinvent, experiment, restrain), with the reason. A commitment that would have to break means the stance is reinvent: say which commitment and why, and continue only if the person's request already asked for a new direction; otherwise ask that one question before building.
3. **Gather the material.** Before any idea, collect what the product is made of: its real data and the range of its numbers, the words its people use, the documents or objects it replaces, its rhythm and its worst cases. Every explorer and every value works from this list.
4. **Explore two or three concepts** for a new product, a new first screen or a reinvent, even when one idea already looks right; only one part with a clear brief goes straight to step 6. Follow the kernel: different ideas, each one sentence plus one structure line, each a working prototype of the first screen. With subagents, give each the brief below in parallel; otherwise build them one at a time without revisiting. A concept you build yourself gets the same brief. Prototypes live in a temporary folder outside the project. Capture each at 390 and 1440 wide.
5. **Choose.** Judge them side by side with the kernel's tests. Pick one; do not blend. Say in two lines why it won and what the runner-up did better.
6. **Build it properly.** In the project's own stack and components when there is a project. When you explored and are rebuilding a screen that already exists, name its files to `workspace.mjs base` first ([../references/workspace.md](../references/workspace.md)); once the rebuild is finished and captured, save it with `workspace.mjs keep <name> a`, which puts the project back as it was, so the person chooses between the original and the rebuild on the page and either choice works. With no project, build one self-contained page in a new folder named for the product, inside the folder you are working in, and give its path under Details. Read the type and colour cards, then write the derivation (the kernel's "Derive, do not pick") before any code: type, colour, composition and imagery, each from a named piece of the material. Real content throughout, including the longest and emptiest cases.
7. **Judge it and revise.** Run the kernel's four tests on screenshots at 300 and 1440 wide and write each verdict. A failed swap or first-screen test sends you back to the derivation, not to the copy. Run `scripts/measure.mjs` and fix every floor failure (contrast, tap size, sideways scroll). `scripts/fingerprint.mjs` flags habits; an empty list is not proof of quality.
8. **Record the direction** when the work set or changed one worth keeping. Add or update `## Direction` in DESIGN.md: the idea, the stance, the derivation lines as commitments (each `proposed` with today's date), the invariants it respects and the opportunities you saw and did not build. With no DESIGN.md, create one holding only this section.
9. **Show it** on the Keen page.
   - `verdict`: the idea, in one sentence a person would repeat.
   - `shots`: the built result at phone and desktop width first. When there was exploration, put the concepts in a `workspace` instead ([../references/workspace.md](../references/workspace.md)): the original first when the screen existed before, with keeping it as its `apply`; then the built winner, marked `suggested`, with applying version A as its `apply` when it was saved with `keep`; then each other concept as its running prototype, named and with its sentence as `bet`, so the person can try them side by side. Where the winner's idea rests on a value worth trying by hand (how much of the screen the one loud thing takes, how warm the palette runs), offer it as `tune` on the winner's view.
   - `changes`: up to five decisions that carry the idea, each with what a default would have been as `before` and what was chosen as `after` ("before": "A centred hero with two buttons", "after": "The day set as a tide table, the swim window the only colour").
   - `steps`: the natural next work. When there was exploration, each losing concept's view carries `apply` set to `/keen create <target>: build concept B (<name>) instead` and a `revise` command for the built winner. Then whatever the build left: usually `/motion storyboard` for the entrance and signature movement, then `/keen harden`.
   - No `problems`.

## The brief for an independent explorer

Give each explorer exactly this, filled in, and nothing from the other concepts:

```text
Build one concept for <product>, for <who>, whose first screen must let them <job>.
Idea: <the sentence>. Structure: <what fills the first screen and how the page divides>.
Material: <the full list from step 3: real data with its ranges, words, objects, rhythm, longest and emptiest cases; say what is invented>.
Invariants: <list>.
Before code, write one line each for type, colour, composition and imagery, naming the material each comes from.
Deliver: one self-contained HTML page in <temp folder>/<letter>/index.html, working at 390 and 1440 wide, no external images
(draw with SVG, canvas or type), faces from a public font service are fine. Do not look at existing apps or websites.
Then reply with the four lines and one sentence: what this page looks like to someone who cannot read its words.
```

## Rules

- **The idea comes from the product's world.** Not from other apps, not from a trend. If the sentence describes a style, it is not an idea.
- **Commit.** One direction, carried everywhere. A tasteful average of three ideas is the failure this job exists to prevent.
- **Restraint is a direction.** When the stance is restrain, the result looks quiet on purpose; the report says so and names where the idea lives (proportion, rhythm, one detail).
- **The floor holds.** Everything in Rules for every job, every readability and accessibility check, reduced motion. A direction that needs to break them is the wrong one.
- **Nothing a person can do is removed** in a redesign of an existing screen. Moving and regrouping is fine.
- **Invented content is labelled.** A demonstration built on sample data or a fictional place says so on the page, where a visitor sees it before they act on it, and the report says so too.
- **Commitments are the person's.** Keen writes them as proposed. It never changes an approved commitment without saying so first.

## Report

Follow the report shape in SKILL.md. "What happened" gives the stance and the idea. "What it means" says what a visitor now understands at first sight that they did not before. Under Details: the concept sentences, the derivation, each test verdict with its reason (a fail stays a fail), the measure results, the fingerprint defaults and what you did about them, and files written. Under "Not checked": states, widths and devices not seen, and anything the idea depends on that only a person can judge (whether the voice fits the brand, whether it feels right in the hand).
