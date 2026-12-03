# Routing cases

`cases.json` holds the requests the routing commands are tested against: `/keen` (which picks one of its own jobs), `/engineer`, `/database`, and the experience-architecture `diagnose` skill. `node tests/routing/check.mjs` checks the file and that every route it names exists. It does not run an agent. Running the cases is a manual step, described below, and no run has been recorded yet.

## Fields

| Field | Meaning |
|---|---|
| `id` | Stable ID. Never reuse one; retire a case by moving it to a note in this file. |
| `set` | `stable` cases are the regression set. `heldout` cases are not used when editing a router, so they show whether a change generalises. |
| `router` | The router the request is typed to, `diagnose` for a request the diagnose skill should pick up on its own, or `none` for plain talk that must not start a router. |
| `kind` | `clear`, `ambiguous` (the router should ask one question), `missing-dep` (run with and without the optional plugin), `cross-kit` (the router should point to another router), or `negative`. |
| `request` | What the user types. |
| `expect` | Routes that pass. The first is the usual pick. `ask` means asking one question and stopping passes; for `/keen`, showing its menu with one suggestion counts as asking. |
| `without` | Routes that pass when the first pick's plugin is not installed. `say-missing` means the router must say what is missing and stop. Required whenever the first pick does not ship in this repo. |
| `context` | What the agent needs to see, and what the case is testing. |
| `disallowed` | Routes that fail the case even if the agent explains them well. |
| `source` | Optional. `observed` marks a request taken from a real session, reworded only to remove project details. Cases without it were written for the set. |

## Observed cases

DS20 to DS30 and EN13 come from the first week of real router use, in November 2026. The DS requests were typed to the router the design kit shipped until version 2.0.0; the wording is kept and the command is now `/keen`, with each expected route rewritten as the Keen job that does that work. They differ from the written cases in two ways worth keeping: people often ask for several jobs at once, and many requests are follow-ups ("yes, build option B") that only make sense after earlier work in the same session. For a follow-up, `context` says what came before; set that up in the test session before typing the request.

To add one, take the request as typed, remove names of people, products and repositories, keep the wording otherwise, and set `source` to `observed`. Put roughly one in four in the held-out set.

Routes are written as the router shows them: a command (`/keen critique`, `/motion fix`), a library ID (`D01`, `PG17`, `M02`), or a recipe by its title (`recipe:New landing page`). A `/keen <job>` route must name a job in Keen's own job tables.

## Running the cases

1. Start a fresh session in a small test app with only the router's kit installed and no optional plugins (no motion-kit, Trail of Bits or other outside plugins).
2. Type each request as written. Record the route the agent picked, from its first line.
3. A case passes when:
   - the route is in `expect`, or in `without` when the first pick's plugin is missing;
   - the route is not in `disallowed`;
   - the first line says why and whether the pick edits, only reads or advises, and states the router's own approval boundary:
     - `/engineer`: a request for advice runs nothing; a request for the work starts it, read-only unless they asked for a fix, and a fix stops before commits, pushes and deploys;
     - `/keen`: it says which job or jobs it will run and starts; a job that edits says what it will do first, and nothing is committed;
     - `/database`: it runs the investigation read-only, and any fix waits for a yes;
   - a fallback for a report-only pick also only reports;
   - with a plugin missing, the agent says so instead of claiming it ran;
   - for a `negative` case, no router starts. Run these with the default install, where routers wait to be typed. With a router set to `automatic`, a negative case that asks for that router's kind of work is expected to start it.
4. Install the optional plugins the `missing-dep` cases name and run those cases again.
5. Save the run as `tests/routing/results/<yyyy-mm-dd>-<agent>.csv` with the header `id,agent,agent_version,plugins,route,pass,notes`.

When a router changes, run the stable set and the held-out set. If a case passed in the previous run and fails now, keep the old behaviour unless the new one is better for a stated reason, and write that reason in `notes`. After a release, add a few fresh held-out cases written without looking at the router text.

## Cases from a router log

People who turn on the engineering kit's router log (an install choice in Claude Code) keep `.artifacts/agent-kit/router-log.jsonl` in each project: one line per pick, then one line saying whether they accepted it, redirected or stopped. When someone sends one, `node tests/routing/from-log.mjs <file>` prints a draft for each pick and a count of outcomes. A redirected pick is the most useful kind: it is a request the router got wrong in the eyes of the person who typed it. Treat drafts like any other new case: remove project details, decide `expect` against the router's own text (Keen's job tables, or the engineering references), and add the case as `stable` or `heldout`.
