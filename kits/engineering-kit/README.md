# engineering-kit

The **Engineering Kit** plugin is in [`plugins/engineering-kit`](plugins/engineering-kit/README.md), with its README. That folder is what Claude Code, Codex and the plugin directory install.

The kit ships four skills, all written for Agent Kit: `/engineer`, `/database`, `/shipshape` and `/engineering-setup`. `/shipshape` joined in version 2.1.0. Since version 2.0.0 the kit ships no skills by other authors. Matt Pocock, whose 14 skills it used to carry, is credited under "Inspired by" in [CREDITS.md](../../CREDITS.md).

## Install

```sh
claude plugin marketplace add AtlasScope/agent-kit
claude plugin install engineering-kit@agent-kit
```

The [repository README](https://github.com/AtlasScope/agent-kit#install) covers cloud sessions, Codex and Cursor.

## What replaced what

Each command the kit used to ship, and what to type now. `/method` is in the working-style kit, which installs separately: `claude plugin install working-style@agent-kit`.

| Before 2.0.0 | Type this now |
|---|---|
| `/diagnosing-bugs` | `/engineer hunt` |
| `/tdd` | `/engineer test-first` |
| `/improve-codebase-architecture` | `/engineer restructure` |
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
