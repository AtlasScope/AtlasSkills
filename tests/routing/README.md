# Routing cases

`cases.json` holds the requests the routing commands are tested against: `/keen` (which picks one of its own jobs), `/engineer`, `/database` and `/experience`. `node tests/routing/check.mjs` checks the file and that every route it names is something AtlasSkills ships. It does not run an agent. Running the cases is a manual step, described below, and no run has been recorded yet.

## Fields

| Field | Meaning |
|---|---|
| `id` | Stable ID. Never reuse one; retire a case by moving it to a note in this file. |
| `set` | `stable` cases are the regression set. `heldout` cases are not used when editing a router, so they show whether a change generalises. |
| `router` | The command the request is typed to, or `none` for plain talk that must not start a command. |
| `kind` | `clear`, `ambiguous` (the router should ask one question), `handoff` (the command should point to another AtlasSkills command in one line), or `negative`. |
| `request` | What the user types. |
| `expect` | Routes that pass. The first is the usual pick. `ask` means asking one question and stopping passes; for `/keen`, showing its menu with one suggestion counts as asking. |
| `context` | What the agent needs to see, and what the case is testing. |
| `disallowed` | Routes that fail the case even if the agent explains them well. |
| `source` | Optional. `observed` marks a request taken from a real session, reworded only to remove project details. Cases without it were written for the set. |

## Observed cases

DS20 to DS30 and EN13 come from the first week of real router use, in November 2026. The DS requests were typed to the design router AtlasSkills shipped before `/keen`; the wording is kept and the command is now `/keen`, with each expected route rewritten as the Keen job that does that work. They differ from the written cases in two ways worth keeping: people often ask for several jobs at once, and many requests are follow-ups ("yes, build option B") that only make sense after earlier work in the same session. For a follow-up, `context` says what came before; set that up in the test session before typing the request.

DS33 to DS42 are requests about screen sizes, from real sessions before December 2026. They were typed in ordinary chat, not to a router, so `/keen` has been put in front of each. Some are shortened to the sentence that matters; the words that remain are as typed. They show what people say in place of "responsive": cut off, cramped, awkward on a 13-inch laptop, boring on the desktop, good on an iPhone. All ten come from one person's sessions and most are about an iPhone or a 13-inch laptop, so tablets, phones held sideways and other people's wording are not represented.

DS43 to DS61 cover the other Keen jobs the same way, from the same sessions and with the same limits. They show the words people use where the job table says something else: "simplify" for distill, "soft" and "slop" for a timid screen (tone, turned up), "crisp this up" for the finishing passes, "plan this out" for shape. No real request was found for writing PRODUCT.md, and too few for `audit`, `harden`, `document` and screen speed to test them with real wording.

Keen went from 22 jobs to 13 in 7.0.0. Cases written for a removed job now expect its successor (`layout` to `distill`, `variants` to `shape`, `bolder` and `quieter` to `tone`, `init` to `document`, `polish` to the finishing passes of `distill`, `type` and `colour`, `onboard` and `convert` to `/traction activation` and `/traction conversion`, `optimize` and `extract` to `/engineer improve` and `/engineer extract`). The requests are unchanged; where a successor was also in `disallowed`, it was taken out of that list. A typed old name, as in DS09, should run its successor and say so in one line.

Refactoring became its own command, `/refactor`, in 8.0.0. `/engineer` no longer reshapes code: EN16 and EN17 keep their requests and now expect it to name `/refactor` and edit nothing. Engineer's job for repeated design values, which was `/engineer refactor`, is `/engineer extract`. NG03 checks that `/refactor` does not start from ordinary talk.

To add one, take the request as typed, remove names of people, products and repositories, keep the wording otherwise, and set `source` to `observed`. Put roughly one in four in the held-out set.

Routes are written as the router shows them: a command (`/keen critique`, `/motion fix`), a library ID (`D01`, `PG17`, `M02`), or a recipe by its title (`recipe:New landing page`). A `/keen <job>` route must name a job in Keen's own job tables; a `/traction <job>` route, a job in Traction's argument hint.

## Running the cases

1. Start a fresh session in a small test app with the AtlasSkills plugin installed and no other plugins.
2. Type each request as written. Record the route the agent picked, from its first line.
3. A case passes when:
   - the route is in `expect`;
   - the route is not in `disallowed`;
   - the first line says why and whether the pick edits, only reads or advises, and states the router's own approval boundary:
     - `/engineer`: a request for advice runs nothing; a request for the work starts it, read-only unless they asked for a fix, and a fix stops before commits, pushes and deploys;
     - `/keen`: it says which job or jobs it will run and starts; a job that edits says what it will do first, and nothing is committed;
     - `/database`: it runs the investigation read-only, and any fix waits for a yes;
   - a fallback for a report-only pick also only reports;
   - for a `negative` case, no command starts. Every command waits to be typed.
4. Save the run as `tests/routing/results/<yyyy-mm-dd>-<agent>.csv` with the header `id,agent,agent_version,plugins,route,pass,notes`.

When a router changes, run the stable set and the held-out set. If a case passed in the previous run and fails now, keep the old behaviour unless the new one is better for a stated reason, and write that reason in `notes`. After a release, add a few fresh held-out cases written without looking at the router text.

## Cases from a router log

Versions before 3.0.0 could keep a router log, `.artifacts/agent-kit/router-log.jsonl`, in each project: one line per pick, then one line saying whether the person accepted it, redirected or stopped. AtlasSkills no longer writes one. When someone sends an old log, `node tests/routing/from-log.mjs <file>` prints a draft for each pick and a count of outcomes. A redirected pick is the most useful kind: it is a request the router got wrong in the eyes of the person who typed it. Treat drafts like any other new case: remove project details, decide `expect` against the router's own text (Keen's job tables, or the engineering references), and add the case as `stable` or `heldout`.
