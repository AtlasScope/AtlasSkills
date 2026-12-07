# shape

Plans a screen or feature that does not exist yet, before any of it is built. The result is a short brief and three arrangements to choose from, drawn the way the product looks.

Interactive. Writes one file, the brief, after a yes. Builds nothing.

## The idea

Most screens that need a critique later were built before anyone decided what they were for. Ten minutes here is cheaper than any job that fixes a screen afterwards. Shape answers four things in this order: who is here, what they came to do, what they need in front of them to do it, and how it could be arranged. The arrangement comes last on purpose.

## Before you start

Read PRODUCT.md and DESIGN.md. Look at two or three screens the product already has, so the new one belongs with them. If there is no PRODUCT.md, work out who the product is for from the request and its screens, say in the brief what you assumed, and carry on. Suggest `/keen init` only when there is nothing to go on.

## Steps

1. **Ask once.** Put every question below that the project's files and the request do not already answer into a single message, each with your best guess as the default, so the person can reply "yes to all" or correct one. Skip any you can answer yourself. Ask the five that matter most, never more.
   - Who lands on this screen, and what did they just do before arriving?
   - What is the one thing they come here to do? What tells them they are done?
   - What do you already have to show them? Real things that exist today, not things that would be nice. If the content does not exist yet, who will write it and keep it current?
   - What must never happen on this screen?
   - Is anything fixed: a deadline, an existing screen it must match, a phone-first audience?
2. **Write the screen's job in one sentence.** "A returning customer reorders last month's box in two taps." If the sentence needs "and", it is two screens. Say so, plan the one the person reaches first, and name the other as a next step.
3. **List the content, ranked.** Everything the person needs to see or do, in three groups: needed to do the job, helpful, and can wait for another screen. Use real examples from the product where they exist, with a realistic longest and shortest case. Nothing goes on the list because screens of this kind usually have it.
4. **Walk the path.** Number the steps from arriving to done. Then name the states this screen will have: nothing yet, loading, a failure, too much, not allowed. One line each on what the person sees.
5. **Draw three arrangements that differ in kind**, not in decoration. They should disagree about what comes first or how the work is split, for example one long page, a step at a time, or a list beside a detail. Draw each in the product's real look when it has one (a DESIGN.md, a design system, real assets or a running app): its colours, type, logo, imagery and real content, so the person sees what users would see. A project with no visual system yet gets plain grey drawings, and the page says so. Draw phone width first, then desk width. Draw them in a temporary folder outside the project, each as one self-contained page, and capture each at both widths. When the screen already exists, capture it too as Today. For each, one line on what it is best at and one on what it costs.
6. **Recommend one** and say why in two lines, tied to the job sentence.
7. **Show it** on the Keen page, as a workspace (see `references/workspace.md`): one view per arrangement, Today first when the screen exists, switched in place at phone or desktop size. When shape is one part of a run that chains skills, show it on the run's one decision page instead (`references/decision-page.md`), with the same drawings.
   - `verdict`: the job sentence.
   - `workspace`: `brief` is the job sentence; each view is `live` (the drawing), its `phone` and `desktop` captures, a four-word name, and a `bet` saying what it is best at and what it costs. Mark the recommended one `suggested`. Its `apply` is `/keen shape <screen>: write the brief for arrangement A (<its name>)`; Today's is `/keen shape <screen>: keep it as it is`.
   - `also`: the content needed to do the job, most important first. The path and the states go under `details` now and into the brief next.
   - No `problems`, and no `steps` for the arrangements.
8. **When they pick, write the brief.** The pick arrives as that command, from the page or typed. Write it to `docs/design/<screen>.md`, or wherever the project already keeps this kind of note. It holds the job sentence, the ranked content, the path, the states and the chosen arrangement with its drawing. Under 60 lines. This is the file the build reads.

## Rules

- **The product's look, not new styling.** The drawings use the look the product already has, so the person judges what users would see. Do not invent a new look here: no colours, fonts or polish the product does not already use, because a fresh style gets judged on taste and the question here is what goes where. Only a project with no visual system yet is drawn in plain grey.
- **Real content only.** A sketch with placeholder text hides the problems real text causes. If the real content does not exist yet, write the most realistic example you can and mark it as made up.
- **Small first.** Draw the phone arrangement before the wide one. What survives at 390 wide is what matters.
- **Count the steps.** Each arrangement says how many taps the job takes. Fewer is better only when nothing needed is hidden to get there.

## What comes next

Offer these as next steps once the brief is written:

1. Build the screen from the brief. Give the person a plain request they can start: "Build the <screen> from the brief at <path>, using the product's existing components."
2. After it is built, `/keen harden` for the states the brief lists, then `/keen polish`.

## Report

Follow the report shape in SKILL.md. "What happened" names the screen's job and the arrangement recommended. "What you need to do" is to pick an arrangement. Under "Not checked", anything in the brief that rests on a guess you made for the person.
