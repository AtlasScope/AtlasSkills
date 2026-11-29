# Agent Kit

One plugin with every skill AtlasScope wrote for Agent Kit. Each area is one command word. Typed alone, the word shows a short menu; typed with a request, it runs the job. Nothing starts unless you type it, and every command runs on your own computer: no account, website or hosted service is needed.

| Command | What it does |
| --- | --- |
| `/keen` | Design jobs (create, critique, audit, distill, polish and 17 more), each ending in plain English with proof you can look at |
| `/studio` | A live page for choosing how an interface looks: buttons, colours, type, surfaces, spacing, motion, icons, fields, navigation, dialogs, data, layout and imagery. Sends a proposal; builds nothing until you say so |
| `/motion` | Set up a motion system, storyboard, build, review or fix interface motion, measured in a real browser |
| `/experience` | Why navigation, links, Back or page structure feel wrong (diagnose), whether the structure should change (rethink), browser proof (verify), and a newcomer's walkthrough of the product |
| `/engineer` | Understand, diagnose and fix difficult code with evidence: what a change reaches, what Git history shows, before-and-after runs |
| `/database` | Read-only PostgreSQL investigations, from wrong numbers to risky migrations |
| `/untangle-codebase` | Refactor a whole codebase in one pass so pieces that change together sit together |
| `/ceo`, `/recommend`, `/harsh-review`, `/viewport-proof` | Explain in plain English, make the call, give direct critique with bounded fixes, judge a screen across sizes with a proof sheet |

Specialist material sits in each skill's `references/` and `jobs/` folders and is read only when a job needs it. The scripts need Node 18 or later; browser checks use a browser the agent can drive.

## Install

This is the candidate that will replace the five separate kits. Until it is approved, install it from a clone:

```sh
claude plugin marketplace add ./plugin
claude plugin install agent-kit@agent-kit-candidate
```

Codex: `codex plugin marketplace add ./plugin`, then `codex plugin add agent-kit@agent-kit-candidate`. Cursor: link `plugin/agent-kit` into `~/.cursor/plugins/local/agent-kit`, or link each folder in `skills/` into `~/.cursor/skills`. `scripts/install-local.sh --candidate` does all three.

All skills here are original and MIT licensed. Studio ships the Geist fonts under the SIL Open Font License (`skills/studio/src/studio/fonts/OFL.txt`).
