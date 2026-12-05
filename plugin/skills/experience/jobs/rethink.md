# Rethink

Read `<skill>/references/judgment.md` (how to decide what should exist), `<skill>/references/evidence.md` (boundaries and how to talk to the owner) and the proposal format in `<skill>/references/formats.md`.

## Static map

Run `ea brief .` now (`node <skill>/scripts/ea.mjs brief .` where `ea` is not found) and read the route summary before going further.

## 1. Start from a diagnosis

A redesign without a diagnosis is decoration. If this conversation has no Diagnose result, build the minimum now: the concept table from the structure playbook (`<skill>/references/layers/structure.md`, step 2) and the responsibility matrix from the navigation playbook (`<skill>/references/layers/navigation.md`, step 2). Name the users' core loops and the organising idea the product uses today.

## 2. Sort the constraints

Read ADRs, design docs and navigation decisions. Sort each constraint:

- **hard**: sign-in and permission boundaries, data ownership, legal requirements, public and partner URL contracts, accessibility;
- **costly to change**: established habits, search traffic, integrations;
- **historical**: decided for reasons that no longer hold.

Only hard constraints bind the options. If the owner set a constraint ("keep the sidebar"), follow it and name the better options it rules out.

## 3. Decide what should exist

Measure today's structure first: `ea reach .` (depth, unreached pages, dead ends, single ways in), `ea names .` (naming conflicts) and `ea task . --path ...` for each core loop. These numbers are the baseline every option is compared with; how to read them is in `<skill>/references/measure.md`.

For every current page, give a verdict from `judgment.md` (keep, merge, demote, promote, move, retire) with its evidence, plus any destination that should be introduced. Then answer the bigger question: does the product's organising idea fit the shape of the users' work, and which alternative idea would fit better?

## 4. Two or three options that differ in kind

Scale this to the question and the evidence. For one item (add this tab, move this page), answer with a recommendation, the end state it moves toward and the first step; skip the proposal files, prototype and consolidation table unless the evidence shows a substantial structural problem. Build the full set below for a structural decision across several pages.

Options change the organising idea, not the spacing. Include one **conservative** option (today's model, cleaned up) and one **ambitious** option when the evidence supports it (a different primary model). The conservative option is there for comparison: recommend it only if the evidence says the current organising idea fits the users' work. For each:

1. The idea in two sentences, and which causes it removes.
2. A proposal JSON in `<out>/proposals/<id>.json`, marking absorbed pages, new destinations and retirements.
3. `ea sitemap <proposal>` prints the site map; save what it prints as `<out>/sitemap-proposed-<id>.mmd`.
4. The state rules for its key screens, each derived from what users expect (`<skill>/references/state-ownership.md`).
5. Tradeoffs: what existing users relearn, how many URLs move (a draft mapping through `ea migrate` counts them), engineering size, risks to hard constraints, and what it makes possible.

Build one prototype with all options: `ea prototype <out>/proposals/*.json --out <out>/prototype.html`. Click through each option's core loops (your browser tool, or `ea journey` against the file served locally) and note where it strains: a destination with no obvious home, breadcrumbs too deep, a tab set that keeps growing.

Write `<out>/consolidation.md`: one row per current page, one column per option (keep, merge→X, tab of X, view of X, move→X, retire, new).

## 5. Present the choice

Run `ea refs <out>/rethink.md --root .` first and fix every reference it marks wrong.

The choice is presented on one decision page, built as `<skill>/references/decision-page.md` says, and nowhere else. When the request goes on to another skill (`/keen` to design the screens), leave the page to it and hand it the output folder. Otherwise build it now:

- **The title is the recommendation**, as a plain sentence about the product ("The front page should lead to more than two doors").
- **Why** is two to four of the measurements from step 3, each led by its number: clicks to a core task, pages with no way in, menus missing a destination.
- **The decision** is one question with the recommendation in it, and says how to reply.
- **The picture** is the screen the decision changes most (usually the entry page), drawn in the product's real look: Today, then each option, at phone and desk width, switched in place. Draw it from the app's own styles, assets and current content. The clickable site-map prototype is a detail file, not the picture.
- **The size table** has one row per option: what using the product would feel like, what changes for current users, the size of the work, and how many URLs move (from the draft mapping).
- **Detail**: why the other options lost and what would change your mind, the hard constraints kept, earlier decisions this reverses, and the paths of `rethink.md`, `consolidation.md`, the site maps and the prototype.

Keep framework vocabulary out of everything above the detail; the report holds it. The chat reply is two or three lines and the page's link.

## 6. Plan the move

For the chosen option (or the recommendation, if the owner wants the plan first), follow `<skill>/references/migration.md`: a mapping for every current URL, `ea migrate`, the blast radius, a sequence of steps that each ship on their own, and regression journeys.

## 7. Implement only on a clear go

Change the app only when the owner has picked an option and explicitly asked you to build it. Then: save the map as it stands (`ea map . --out <out>/before`), confirm the first step's scope, work on a new branch, one step per commit, and after each step run `ea diff <out>/before/model.json . --mapping <mapping.json> --ci` and the regression journeys with Verify (`ea journey <spec> --ci`). When the work is done, `ea task . --path ... --before <out>/before/model.json` shows what each core loop gained. Never remove old routes in the same step that adds their redirects. Preserve every hard constraint; if a step would weaken one, stop and say so.

## Output

`<out>/` holds `rethink.md` (diagnosis summary, constraints, page verdicts, options, recommendation), `proposals/`, `sitemap-proposed-*.mmd`, `consolidation.md`, `prototype.html` and `migration/`. These are detail files. What the owner is given is the one decision page from step 5, which links to them.
