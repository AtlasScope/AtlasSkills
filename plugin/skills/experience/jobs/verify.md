# Verify

Read `<skill>/references/formats.md` (journey spec) and `<skill>/references/toolkit.md` (browser modes and what the checks catch).

## Static map

Run `ea brief . --area chrome,continuity` now (`node <skill>/scripts/ea.mjs brief . --area chrome,continuity` where `ea` is not found) and read the route summary before going further.

## 1. Get a target

A running URL is required. Use the one the user named. If the user said how to run the app, start it that way; if only a dev script exists, ask once before starting it. Stop anything you started. For signed-in journeys use test accounts: cookies or a storage-state file from the user, or the project's seed data. Define each account the journeys need under `profiles` (for example `member` and `admin`). Never use real personal accounts or create accounts without permission.

## 2. Choose journeys from intent

Derive them from the route map, the request and any findings to confirm. Write each journey's `intent` in user terms. Cover what applies:

- the core loops (find → open → act → return), with `label` and `sameAs` to check the user comes back to the view they left;
- shared links: `coldOpen` on representative URLs `as: "signed-out"` (sign-in must keep the destination), `as: "same"` (the URL alone reproduces the view) and as another profile where permissions differ;
- new tabs: `openInNewTab` on list rows, cards, breadcrumbs and menu items, which catches clickable things that are not links;
- transitions between navigation systems (sidebar → tab → contextual link → Back);
- overlays (open, Back, Escape, refresh while open, a link to it);
- switching records (next/previous, search jump, related records) with typed input in progress;
- the same loops at `mobile` and at any narrow width the product is used at, such as `560x900` for a side panel.

Add `expect` only for promises the product makes; the automatic checks cover generic breakage.

## 3. Run

`ea journey <spec> --out <out>/journeys` (add `--screenshots` only when a visual matters). Run it from the app root, with nothing in front of `ea`: the runner looks for the project's Playwright from the current folder. A suite over several viewports can take minutes; where the session limits how long a command may run, run one viewport at a time (`--viewport mobile`) or run it in the background. Use the runner for navigation checks rather than hand-written browser scripts: it records history push and replace counts and full state snapshots, which the checks depend on. If one interaction truly cannot be expressed as steps, script only that part and record `ea probe` snapshots so `ea transitions` can analyse it. Without Playwright, drive your browser tools, run the `ea probe` output after each step, assemble the log, and run `ea transitions <log>`.

Safety is built in and stays on: write requests are blocked unless the spec lists them in `allowWrites` (allow only what a journey must do, such as signing in), typed values and cookie values are replaced by a length and fingerprint everywhere the runner writes (step descriptions, errors, logs and reports), secret-looking URL parameters are masked, and page text is dropped before the log is written. Blocking write requests does not make a run read-only: some apps change data through ordinary page loads or links. Run journeys against a local or staging copy with test accounts, never production with real data. Never automate destructive actions (delete, pay, send, change an account), and stay on the host the user gave you.

## 4. Read the result honestly

Open `transitions.md`. Its first line is the verdict:

- **PASS**: every stated check was met, no journey stopped, and the automatic checks found no defect you have not accepted. Only this is a verified result.
- **FAIL**: a stated check failed, a journey stopped, or the automatic checks found a defect. Heuristic warnings (likely, judgment, info) never fail a run.
- **EXPLORATORY**: nothing failed, but no stated check was evaluated, so nothing was verified. Report findings as discovered.

If a defect is intended behaviour, list it under `accept` in the spec with a reason (`{"type": "view-state-push", "journey": "record-tabs", "reason": "tabs are separate places"}`) rather than deleting the check.

- **Journeys that did not finish** are listed first. A step that could not run (a missing button, a timeout) fails the journey and skips the rest. Fix the step and rerun, or report the app problem that made it fail. Never call such a journey verified.
- **Failed checks** are broken promises: report each with the step.
- **Anomalies**: for each `defect` or `likely`, rerun the step alone to rule out flakiness, compare the state before and after, and find the responsible code. `judgment` items, such as tab clicks that add history entries, are product decisions; present them as questions with a recommendation. `info` items (focus left on the page body, stale titles) are real accessibility and polish issues; group them.
- `write-blocked` means a step tried to change data and was stopped; check that the journey still tested what it meant to.

## 5. After a restructure, show what changed

When the request is about a change to pages or navigation, compare the maps as well as running the journeys. The before map is the `model.json` an earlier Diagnose, Rethink or `ea map` saved (the static map above names today's folder); without one, say that only the current structure was measured.

- `ea diff <before model.json> . --mapping <mapping.json>` lists pages added and removed, pages that became unreachable, moved further from the entry point or turned into dead ends, new links to nothing, and navigation labels that changed. `--ci` exits 1 on a regression.
- `ea task . --path /a,/b,/c --before <before model.json>` gives the steps, choices and fields of a task before and after.

Both read source only and end with what they could not see (`<skill>/references/measure.md`). A page the diff calls unreachable is confirmed with a journey or a crawl before it is reported as broken.

## 6. Record

One finding record per real problem (`<skill>/references/evidence.md`), class reproduced, with the journey id and step. Keep `journeys.json` as a regression suite: `ea journey journeys.json --base <url> --ci` exits 0 on PASS, 1 on FAIL and 2 when nothing was verified.

## Output

`<out>/journeys/` holds `journey-log.json`, `transitions.md` and `transitions.mmd` from the runner, `journeys.json`, which you save there, and `journeys.md`, which you write: the reproduced findings and a coverage table (journey × viewport × finished, passed or failed). Keep one `journeys.json` that can be run again: put steps that can only happen once (joining, creating a record) in a separate setup spec. In chat, say what was reproduced, what passed, what could not be tested and why, in plain words.
