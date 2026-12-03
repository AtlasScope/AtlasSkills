# Engineering Kit

Three engineering skills for AI coding agents, all written for Agent Kit. `/engineer` finds out what is true in a codebase before it changes anything, and `/database` does the same for PostgreSQL. Both run only when you type them, unless you choose in Claude Code to let them start on their own (see `/engineering-setup`).

It is the engineering sibling of [design-kit](https://github.com/AtlasScope/agent-kit/tree/main/kits/design-kit). Used the kit before version 2.0.0? [What replaced what](https://github.com/AtlasScope/agent-kit/blob/main/kits/engineering-kit/README.md#what-replaced-what) lists each old command and what to type now.

## Commands

| Command | What it does |
|---|---|
| `/engineer` | Describe what is going on and it does the job you asked for: maps what a change would reach, diagnoses a bug or slowdown, simplifies, fixes or verifies. It reads unless you ask for a fix, and a fix stops before commits, pushes and deploys. It also hunts a stubborn or intermittent bug, works test-first, restructures an area or surveys the whole codebase for where change is expensive, and records a decision. Seven scripts give it evidence: who depends on a file and what running it writes, what the Git history shows changing together, before-and-after runs in throwaway copies, the same command run many times to measure flakiness, the first commit where a command starts failing, proof that a new test fails without the change, and a ranked survey of the repository. A hard problem can end on the AtlasScope page, where you check the evidence behind each next step and start the one you want. Ask only what to do and it names one starting move from the field guide in `library/library.json` (originally the Agent Engineering Field Guide). |
| `/database` | Describe a PostgreSQL problem in plain words (wrong numbers, heavy writes, a crowded schema, cost, a risky migration) and get one database investigation, run read-only when the session can reach the code and database. A disputed figure gets its definition pinned down, an independent recount and a bridge whose steps add up exactly to the gap. Queries run through psql in one read-only transaction with time limits, and results can be saved as evidence. Works on any Postgres host. Prompts come from the prompt library. |
| `/engineering-setup` | Claude Code only. Explains in plain words the two install choices (whether `/engineer` and `/database` start on their own, and whether to keep a local log of picks), then saves your answers to your settings after showing the change. Takes effect next session. |

## Jobs inside /engineer

Type the job after the command, or describe the problem and `/engineer` picks.

| Type | For |
|---|---|
| `/engineer hunt` | A bug that keeps coming back, comes and goes, or used to work: make it fail on demand, shrink it, find the commit or condition where it starts. |
| `/engineer test-first` | Building one behavior at a time: a failing test, the plainest code that passes, then tidy. |
| `/engineer restructure` | Finding where change is expensive across the codebase, grouping the problems under the few fixes that remove them, and doing the ones you choose. |
| `/engineer record` | Writing a decision record or a glossary entry in the project's own format. |

## Pairs well with

The working-style kit's `/method` covers the working methods around the code: `/method pressure` interviews you about a plan, `/method research` checks a question against primary sources, `/method retro` reviews a session that went badly, and `/method docs` writes a document agents read. Install it with `claude plugin install working-style@agent-kit`.

Trail of Bits publishes security skills one plugin at a time. These fit a TypeScript, Postgres and GitHub Actions stack:

```sh
claude plugin marketplace add trailofbits/skills
claude plugin install insecure-defaults@trailofbits
claude plugin install supply-chain-risk-auditor@trailofbits
claude plugin install agentic-actions-auditor@trailofbits
claude plugin install sharp-edges@trailofbits
claude plugin install differential-review@trailofbits
claude plugin install variant-analysis@trailofbits
claude plugin install property-based-testing@trailofbits
claude plugin install dimensional-analysis@trailofbits
claude plugin install spec-to-code-compliance@trailofbits
claude plugin install audit-context-building@trailofbits
claude plugin install goal-prompt@trailofbits
```

## Install

**Claude Code on a computer**

```sh
claude plugin marketplace add AtlasScope/agent-kit
claude plugin install engineering-kit@agent-kit
```

Update with `claude plugin marketplace update agent-kit` and `claude plugin update engineering-kit@agent-kit`. Remove with `claude plugin uninstall engineering-kit@agent-kit`.

**Codex on a computer**

```sh
codex plugin marketplace add AtlasScope/agent-kit
codex plugin add engineering-kit@agent-kit
```

**Cloud Claude Code sessions**

Add this to the repo's `.claude/settings.json`, merged with anything already there:

```json
{
  "extraKnownMarketplaces": {
    "agent-kit": { "source": { "source": "github", "repo": "AtlasScope/agent-kit" } }
  },
  "enabledPlugins": { "engineering-kit@agent-kit": true }
}
```

## Rebuilding the /engineer catalog

The router's references (`start-here.md` and `investigations.md`) come from `library/library.json`. After editing the investigations, thinking prompts, symptoms or engineering commands there, run `node kits/engineering-kit/scripts/build_references.mjs` from the repo root. `node library/check.mjs` fails while they are out of date.

## Rebuilding the /database reference

The `/database` prompts come from `library/library.json`. After editing them there, run `node kits/engineering-kit/scripts/build_database_references.mjs` from the repo root. `node library/check.mjs` fails while it is out of date.
