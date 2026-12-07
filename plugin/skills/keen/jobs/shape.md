# shape

Plans a screen and compares options before anyone commits to one. For a screen or feature that does not exist yet, it writes a short brief and draws three arrangements in the product's look. For one part of a screen that exists (a header, a card, a pricing table) it builds two or three real versions beside the original and applies the one the person picks.

Interactive. A new screen: writes one file, the brief, and builds nothing. One part of an existing screen: edits files only for the version chosen.

## The idea

Most screens that need a critique later were built before anyone decided what they were for, and most people cannot say what they want from a design until they see something they do not want. Describing options in words does not help; seeing real ones does. Every option shape offers must differ in kind: three shades of the same idea give the person nothing to choose between.

## Which kind

- **A new screen or feature**, or several screens that need planning: the drawn arrangements and the brief, below.
- **One part of a screen that exists**, where the person says "I don't love it, but I can't say why": built versions, further down. When the job was typed as `variants`, this is the kind.
- A whole existing screen or a whole product that they want redone: narrow it to one part with one question, or suggest `/keen critique` to find which part matters, or `/keen create` for a new direction.

## Before you start

Read PRODUCT.md and DESIGN.md, and the notes in the code of any part you will touch. Look at two or three screens the product already has, so the new one belongs with them. If there is no PRODUCT.md, work out who the product is for from the request and its screens, say what you assumed, and carry on. Suggest `/keen document` only when there is nothing to go on.

## A new screen: drawn arrangements and a brief

Shape answers four things in this order: who is here, what they came to do, what they need in front of them to do it, and how it could be arranged. The arrangement comes last on purpose.

1. **Answer these.** Work out each one from the project's files and the request, and state your answers at the top of the brief so the person can correct one. Ask only when a wrong guess would waste the whole job, and then once, in a single message, with your best guess as the default.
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
7. **Show it** on the Keen page, as a workspace ([../references/workspace.md](../references/workspace.md)): one view per arrangement, Today first when the screen exists, switched in place at phone or desktop size. When shape is one part of a run that chains skills, show it on the run's one decision page instead ([../references/decision-page.md](../references/decision-page.md)), with the same drawings.
   - `verdict`: the job sentence.
   - `workspace`: `brief` is the job sentence; each view is `live` (the drawing), its `phone` and `desktop` captures, a four-word name, and a `bet` saying what it is best at and what it costs. Mark the recommended one `suggested`. Its `apply` is `/keen shape <screen>: write the brief for arrangement A (<its name>)`; Today's is `/keen shape <screen>: keep it as it is`.
   - `also`: the content needed to do the job, most important first. The path and the states go under `details` now and into the brief next.
   - No `problems`, and no `steps` for the arrangements.
8. **When they pick, write the brief.** The pick arrives as that command, from the page or typed. Write it to `docs/design/<screen>.md`, or wherever the project already keeps this kind of note. It holds the job sentence, the ranked content, the path, the states and the chosen arrangement with its drawing. Under 60 lines. This is the file the build reads.

Rules for drawings:

- **The product's look, not new styling.** Do not invent a new look here: no colours, fonts or finish the product does not already use, because a fresh style gets judged on taste and the question here is what goes where. Only a project with no visual system yet is drawn in plain grey.
- **Real content only.** A sketch with placeholder text hides the problems real text causes. If the real content does not exist yet, write the most realistic example you can and mark it as made up.
- **Small first.** Draw the phone arrangement before the wide one. What survives at 390 wide is what matters.
- **Count the steps.** Each arrangement says how many taps the job takes. Fewer is better only when nothing needed is hidden to get there.

## One part of an existing screen: built versions

1. **Fix the target.** One part of one screen.
2. **Remember the current version.** Run `workspace.mjs base <name>` on every file the versions will touch ([../references/workspace.md](../references/workspace.md)). Uncommitted changes are fine: they are remembered as part of the original and of every version. Capture the original at 390 and 1440 wide, and as a running page when it can be one. Wait for any opening animation to finish before every capture, so all are caught in the same settled state. The original is always the first view, "keep it as it is".
3. **Choose directions that disagree.** Three is the usual number; two is right when the part has only two honest answers. Pick from the list below, and say in one line what each is betting on.
4. **Build each one for real**, in the project's code, with the product's real content and its own colours, fonts and components. After building one, capture it the same way as the original, then run `workspace.mjs keep <name> a` (then `b`, `c`): it saves the version outside the project and puts the code back exactly as it was before the next. The working copy ends as it began.
5. **Show them** in a workspace on the Keen page.
   - `workspace.views`: "Now" first, marked `original`, then "A: <name>", "B: <name>", "C: <name>", your recommendation marked `suggested`. Each has its running page or captures, its bet and cost in one line, `apply` set to `/keen shape <the part>: apply version A (<its name>)` and `revise` set to `/keen shape <the part>: revise version A (<its name>)`. The original's `apply` is `/keen shape <the part>: keep it as it is`.
   - `tune` on a running version: the two to four values its bet depends on and a person would want to try by hand. Versions that differ in kind usually differ in what is worth tuning too: the price size for a version that leads with the price, the row density for one that shows everything.
   - `workspace.brief`: the request in one line. `verdict`: what the versions disagree about. No `problems` and no `steps`.
6. **Revise when asked.** A request arrives as a `revise` command with a `NOTE:` line holding the person's words, or the parts they pointed at and the values they tuned ([../references/workspace.md](../references/workspace.md)), or typed in the conversation. Run `workspace.mjs put <name> a`, make what was asked and nothing more, capture it again, `keep` it again, set the view's `note` to what changed, and `add` the same page. Their open page updates in place. There is no limit on rounds for one version, but if the third request contradicts the first, say so.
7. **Apply the pick.** It arrives as that view's `apply` command, from the page or typed. Run `workspace.mjs apply <name> a` (or `base` for "keep it"), set any tuned values it carries, then run the project's own checks, capture it again and add a before-and-after page. If `apply` prints `SOURCE_CHANGED`, follow [../references/workspace.md](../references/workspace.md): nothing of the person's is overwritten without being saved and put back.
8. **If none is right**, ask what was closest and what was wrong with it, and build one more round from that answer. Two rounds of new versions at most; after that the problem is not this part, and `/keen critique` is the better job.

Ways for versions to differ:

- **What comes first.** Lead with the number, the picture, the action or the explanation.
- **How much is shown.** Everything at once, or the essentials with the rest one tap away.
- **How it is arranged.** A row, a stack, a grid, a list beside a detail.
- **How loud it is.** Quiet and plain, or one strong element with everything else stepped back.
- **Who it speaks to.** A first-time visitor or someone who uses it every day.

Rules for versions:

- **Different in kind.** Write each version's structure in one line before building (what comes first, how the part divides). Two matching lines, or two versions a stranger could not tell apart at thumbnail size, are one version.
- **Real, not mocked.** Each version runs in the real product with real content, so what the person picks is what they get.
- **Every version is one you would ship.** No straw options built to make the favourite look good.
- **Every version passes the basics.** Readable text, controls big enough to press, nothing scrolling sideways. Measure with `node <skill-dir>/scripts/measure.mjs`, running what it prints inside the page.
- **Nothing a person can do is missing** from any version.
- **Every version obeys DESIGN.md and the notes in the code.** If the most interesting direction would break one, build it anyway only as the third version, and say on its step which rule it breaks, so the person chooses it knowingly.
- **Leave no trace.** Nothing from the versions not chosen stays in the code, and nothing is committed or stashed on the way.

## What comes next

Once a brief is written, offer: building the screen from the brief, as a plain request the person can start ("Build the <screen> from the brief at <path>, using the product's existing components"); then, after it is built, `/keen harden` for the states the brief lists.

## Report

Follow the report shape in SKILL.md. For a new screen, "What happened" names the screen's job and the arrangement recommended, and "What you need to do" is to pick an arrangement. For built versions, before the pick "What happened" says the versions were built and put back and "What you need to do" is to compare them, ask for changes or pick one; after the pick, a new page shows before and after and says what changed in plain words. Under Details, the files changed, and any edit of the person's that was merged or made again. Under "Not checked", anything in the brief that rests on a guess you made for the person, and states and widths of a chosen version you did not capture.
