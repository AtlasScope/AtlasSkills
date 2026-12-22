# AtlasSkills

One plugin with every AtlasSkills skill. AtlasScope wrote all of them; none is borrowed and none needs another plugin. Each area is one command word. Type a command with a request to do the job. Commands with several jobs can show a menu. Nothing starts unless you type it, and every command runs on your own computer: no account, website or hosted service is needed.

One thing runs without being typed, in Claude Code only: a page check (`hooks/page-check.mjs`). After a file is written or an artifact published, it looks at it only if it is a page an AtlasSkills command made, recognised by the AtlasScope header every such page carries, and tells the agent what is missing. Every other file gets no output. It reads text, changes nothing and sends nothing anywhere.

| Command | What it does |
| --- | --- |
| `/keen` | All 14 existing design jobs, including create, shape, critique, audit and distill, with proof you can inspect |
| `/envision` | Explore a new screen or a redesign. Compare working versions that use your project’s content, get a recommendation and open the full page in Studio to try visual options and refine your favorite. |
| `/deslop` | Lighten an existing screen by tightening copy, simplifying borders and refining interaction cues. Keep the design recognizable and check the affected sizes. Use `/keen deslop` for a broader rework. |
| `/studio` | A live page for choosing how an interface looks: colours, type, buttons, surfaces, spacing, motion, icons, fields, navigation, dialogs, data, layout and imagery. It sends a proposal and builds nothing until you say so |
| `/motion` | Set up a motion system, storyboard, build, review or fix interface motion, measured in a real browser |
| `/write` | Check, tighten or rewrite prose, with before-and-after numbers and a check that every fact survived |
| `/experience` | Why navigation, links, Back or page structure feel wrong (`diagnose`), whether the structure should change (`rethink`), browser proof (`verify`), and a newcomer's walk through the product (`walkthrough`) |
| `/traction` | Whether people start, reach the product's value, come back and pay: funnels, retention, A/B tests, landing and pricing pages |
| `/worst` | A ranked decision board of the worst things about a site, found by walking it as several kinds of user, with a screenshot for each; it proposes and changes nothing |
| `/engineer` | Understand, diagnose and fix difficult code with evidence: what a change reaches, what Git history shows, before-and-after runs |
| `/refactor` | Use `/refactor everything` to remove duplicate work and hidden steps across a repository, or name one target. Compare behavior before and after. Use `/refactor plan everything` for a read-only proposal. |
| `/database` | PostgreSQL investigations, read-only, from wrong numbers to risky migrations, and a review of migration files before they run |
| `/shipshape` | Whether a change is ready, whether a release is live, how to undo it, and a project health check |
| `/recommend`, `/harsh-review` | Make the call, or explain in plain English with `/recommend explain`; give direct critique with bounded fixes |
| `/method` | Seven working methods, from challenging a plan to a retrospective |
| `/go` | Turn the current discussion into a substantial round of work, carried through and checked, with a report of what was proven |

Specialist material sits in each skill's `references/` and `jobs/` folders and is read only when a job needs it. The scripts need Node 18 or later. Browser checks use Playwright when the project has it, and `/worst` uses the project's own Playwright; `/database` needs `psql`.

## Install

Claude Code:

```sh
claude plugin marketplace add AtlasScope/atlasskills
claude plugin install atlasskills@atlasscope
```

Codex:

```sh
codex plugin marketplace add AtlasScope/atlasskills
codex plugin add atlasskills@atlasscope
```

Cursor and any other tool that reads skill folders:

```sh
npx skills add AtlasScope/atlasskills
```

In Claude Code the commands are also reachable as `/atlasskills:keen` and so on. In Codex, type `$atlasskills:keen`, or type `$` and pick from the list; a bare `$keen` works only when the skills were copied with `npx skills add`.

## Coming from the five kits

AtlasSkills used to be five plugins: `design-kit`, `motion-kit`, `engineering-kit`, `experience-architecture` and `working-style`. This plugin replaces all of them. Uninstall the old ones and install this one.

| Before | Now |
| --- | --- |
| `/diagnose`, `/rethink`, `/verify`, `/walkthrough` | `/experience diagnose`, `/experience rethink`, `/experience verify`, `/experience walkthrough` |
| `/fix-writing` | `/write` |
| `/design-setup`, `/engineering-setup`, automatic start | Removed. Every command runs only when you type it, so there is nothing to set up |

### What replaced what

Until version 2.0.0, AtlasSkills also shipped skills by other authors (credited in [CREDITS.md](../CREDITS.md)). Each command it used to ship, and what to type now:

| Before 2.0.0 | Type this now |
|---|---|
| `/design` (the router) | `/keen` |
| `/design next` (recipes, one step at a time) | Run the recipe's steps from the [library](https://www.atlasscope.dev/prompts), one per message |
| `/palette-builder` | `/studio` |
| `/web-typography` | `/keen type` |
| `/refactoring-ui` | `/keen distill` |
| `/top-design` | `/keen create` |
| `/hallmark`, `/hallmark redesign`, and choosing a genre | `/keen create` |
| `/hallmark audit` | `/keen critique` |
| `/ux-heuristics`, `/steve-jobs-design-review`, `/design-everyday-things` | `/keen critique` |
| `/prototype` | `/keen shape` |
| `/oklch-skill`, `/color-expert` | `/keen colour`, or `/studio` to choose a palette by looking |
| `/ux-writing` | `/keen words` |
| `/cro` | `/traction conversion` |
| `/ios-hig-design` | `/keen native` |
| `/mobile-native` | `/keen adapt` |
| `/break-ui` | `/keen harden` |
| `/emil-design-eng` | The finishing passes of `/keen distill`, `/keen type` and `/keen colour` |
| `/animate`, `/animate-expo`, `/apple-design`, `/microinteractions` | `/motion build` |
| `/review-animations`, `/find-animation-opportunities`, `/improve-animations` | `/motion review` |
| `/animation-performance` | `/motion fix` |
| `/animation-vocabulary` | `/motion` with the effect described in your own words |

| Before 2.0.0 | Type this now |
|---|---|
| `/diagnosing-bugs` | `/engineer hunt` |
| `/tdd` | `/engineer test-first` |
| `/improve-codebase-architecture` | `/engineer restructure` to find the fixes, then `/refactor` to carry one out |
| `/grill-me` | `/method pressure` |
| `/grill-with-docs` | `/method pressure record`, which writes glossary terms and decision records as the interview settles them |
| `/research` | `/method research` |
| `/retro` | `/method retro` |
| `/wizard` | `/method walk` |
| `/to-questionnaire` | `/method ask` |
| `/wait-what` | `/method again` |

Four more skills were helpers the commands above called. Nobody typed them, and their work now sits inside these jobs.

| Helper before 2.0.0 | Where its work is now |
|---|---|
| `grilling` | `/method pressure` |
| `codebase-design` | `/engineer restructure` |
| `domain-modeling` | `/engineer record` for one decision or term, `/method pressure record` during a plan interview |
| `writing-for-agents` | `/method docs` |

All skills are MIT licensed. Studio ships the Geist fonts under the SIL Open Font License (`skills/studio/src/studio/fonts/OFL.txt`).
