# Engineering Kit

Four engineering skills for AI coding agents, all written for Agent Kit. `/engineer` finds out what is true in a codebase before it changes anything, and `/database` does the same for PostgreSQL. Both run only when you type them, unless you choose in Claude Code to let them start on their own (see `/engineering-setup`). `/shipshape` says where a change or a project really stands, and always waits to be typed.

It is the engineering sibling of [design-kit](https://github.com/AtlasScope/agent-kit/tree/main/kits/design-kit). Used the kit before version 2.0.0? [What replaced what](https://github.com/AtlasScope/agent-kit/blob/main/kits/engineering-kit/README.md#what-replaced-what) lists each old command and what to type now.

## Commands

| Command | What it does |
|---|---|
| `/engineer` | Describe what is going on and it does the job you asked for: maps what a change would reach, diagnoses a bug or slowdown, simplifies, fixes or verifies. It reads unless you ask for a fix, and a fix stops before commits, pushes and deploys. It also hunts a stubborn or intermittent bug, works test-first, restructures an area or surveys the whole codebase for where change is expensive, and records a decision. Seven scripts give it evidence: who depends on a file and what running it writes, what the Git history shows changing together, before-and-after runs in throwaway copies, the same command run many times to measure flakiness, the first commit where a command starts failing, proof that a new test fails without the change, and a ranked survey of the repository. A hard problem can end on the AtlasScope page, where you check the evidence behind each next step and start the one you want. Ask only what to do and it names one starting move from the field guide in `library/library.json` (originally the Agent Engineering Field Guide). |
| `/database` | Describe a PostgreSQL problem in plain words (wrong numbers, heavy writes, a crowded schema, cost, a risky migration) and get one database investigation, run read-only when the session can reach the code and database. A disputed figure gets its definition pinned down, an independent recount and a bridge whose steps add up exactly to the gap. Queries run through psql in one read-only transaction with time limits, and results can be saved as evidence. Works on any Postgres host. Prompts come from the prompt library. |
| `/shipshape` | Gets a change out safely and checks a project's health. It answers in plain English whether a change is ready to ship, whether a release is live and working, and what has piled up in a project, and it writes the commit and pull request or undoes a release when you ask. Five jobs and four read-only scripts, listed below. Nothing is pushed, merged, deployed or deleted until you say go to one list of actions. It runs only when you type it. |
| `/engineering-setup` | Claude Code only. Explains in plain words the two install choices (whether `/engineer` and `/database` start on their own, and whether to keep a local log of picks), then saves your answers to your settings after showing the change. Takes effect next session. |

## Jobs inside /engineer

Type the job after the command, or describe the problem and `/engineer` picks.

| Type | For |
|---|---|
| `/engineer hunt` | A bug that keeps coming back, comes and goes, or used to work: make it fail on demand, shrink it, find the commit or condition where it starts. |
| `/engineer test-first` | Building one behavior at a time: a failing test, the plainest code that passes, then tidy. |
| `/engineer restructure` | Finding where change is expensive across the codebase, grouping the problems under the few fixes that remove them, and doing the ones you choose. |
| `/engineer record` | Writing a decision record or a glossary entry in the project's own format. |

## Jobs inside /shipshape

Type the job after the command, or describe the situation and `/shipshape` picks. It reports and carries out what you approve. A fix it finds a need for goes to `/engineer`, and a write-up such as a retrospective goes to the working-style kit's `/method`.

| Type | You get |
|---|---|
| `/shipshape ready` | Whether the change can go out, what it touches by risk area (database, sign-in, payments, configuration, dependencies), and what was and was not tested. |
| `/shipshape pr` | The commit and pull request text, stating what changed, why, what was checked and what was not. The pull request is opened once you say go. |
| `/shipshape live` | Which of merged, live and verified is true for a release, each with its evidence. |
| `/shipshape undo` | The smallest safe way to undo a release and what it will not undo, such as a migration or an email already sent. It runs on your go. |
| `/shipshape health` | What needs attention now, what can wait, and a cleanup list for one go. Add `repo`, `ci` or `deps` to check one area. |

Four Node scripts gather the evidence. Each reads the project and changes nothing, prints plain text or `--json`, masks anything shaped like a credential, ends with what it could not check, and stays offline unless you pass `--online`.

| Script | Reports |
|---|---|
| `change.mjs` | What is in a change: files by risk area, size, whether tests changed with the code, and what should stop it, such as a credential, conflict markers, a focused test or an edited migration. |
| `repo.mjs` | What has piled up: branches sorted by what can be proved about them, worktrees and stashes, secrets and large files in history, missing licence and ignore rules, and dead configuration. |
| `deps.mjs` | What the lockfiles show: a lockfile and manifest that disagree, packages from outside the registry, missing integrity hashes. With `--online` it adds known vulnerabilities, deprecated packages and long-unreleased ones, and sends public package names and versions to api.osv.dev and registry.npmjs.org. |
| `ci.mjs` | Whether GitHub Actions workflows are safe and lean. Given recent runs, from a saved export or through `gh` with `--online`, it also reports what is failing, slow or flaky. |

`/shipshape` keeps planned, started, changed, tested, merged, live and verified apart, and uses each word only with its evidence. It reports a test as passed only when it ran the test or can point to the CI run.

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
