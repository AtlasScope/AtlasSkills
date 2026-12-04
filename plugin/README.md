# Agent Kit

One plugin with every Agent Kit skill. AtlasScope wrote all of them; none is borrowed and none needs another plugin. Each area is one command word. Typed alone, the word shows a short menu; typed with a request, it does the job. Nothing starts unless you type it, and every command runs on your own computer: no account, website or hosted service is needed.

| Command | What it does |
| --- | --- |
| `/keen` | Design jobs (create, critique, audit, distill, polish and 17 more), each ending in plain English with proof you can look at |
| `/studio` | A live page for choosing how an interface looks: colours, type, buttons, surfaces, spacing, motion, icons, fields, navigation, dialogs, data, layout and imagery. It sends a proposal and builds nothing until you say so |
| `/motion` | Set up a motion system, storyboard, build, review or fix interface motion, measured in a real browser |
| `/write` | Check, tighten or rewrite prose, with before-and-after numbers and a check that every fact survived |
| `/experience` | Why navigation, links, Back or page structure feel wrong (`diagnose`), whether the structure should change (`rethink`), browser proof (`verify`), and a newcomer's walk through the product (`walkthrough`) |
| `/traction` | Whether people start, reach the product's value, come back and pay: funnels, retention, A/B tests, landing and pricing pages |
| `/engineer` | Understand, diagnose and fix difficult code with evidence: what a change reaches, what Git history shows, before-and-after runs |
| `/database` | PostgreSQL investigations, read-only, from wrong numbers to risky migrations |
| `/shipshape` | Whether a change is ready, whether a release is live, how to undo it, and a project health check |
| `/ceo`, `/recommend`, `/harsh-review` | Explain in plain English, make the call, give direct critique with bounded fixes |
| `/viewport-proof` | Judge a screen across sizes with a proof sheet |
| `/method` | Seven working methods, from challenging a plan to a retrospective |

Specialist material sits in each skill's `references/` and `jobs/` folders and is read only when a job needs it. The scripts need Node 18 or later. Browser checks use Playwright when the project has it; `/database` needs `psql`; `/viewport-proof` needs Python 3.

## Install

Claude Code:

```sh
claude plugin marketplace add AtlasScope/agent-kit
claude plugin install agent-kit@agent-kit
```

Codex:

```sh
codex plugin marketplace add AtlasScope/agent-kit
codex plugin add agent-kit@agent-kit
```

Cursor and any other tool that reads skill folders:

```sh
npx skills add AtlasScope/agent-kit
```

In Claude Code the commands are also reachable as `/agent-kit:keen` and so on. In Codex, type `$keen`.

## Coming from the five kits

Agent Kit used to be five plugins: `design-kit`, `motion-kit`, `engineering-kit`, `experience-architecture` and `working-style`. This plugin replaces all of them. Uninstall the old ones and install this one.

| Before | Now |
| --- | --- |
| `/diagnose`, `/rethink`, `/verify`, `/walkthrough` | `/experience diagnose`, `/experience rethink`, `/experience verify`, `/experience walkthrough` |
| `/fix-writing` | `/write` |
| `/design-setup`, `/engineering-setup`, automatic start | Removed. Every command runs only when you type it, so there is nothing to set up |

All skills are MIT licensed. Studio ships the Geist fonts under the SIL Open Font License (`skills/studio/src/studio/fonts/OFL.txt`).
