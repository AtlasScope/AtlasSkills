# Instruments

Four scripts, Node 18 or later, no dependencies. They live in this skill's `scripts/` folder (`<skill-dir>` is the folder SKILL.md was loaded from) and run from inside the repository being reshaped. Each prints what it could not measure; read that part. Paths are relative to where the command runs unless `--root` is given. Exit code 2 is a usage error.

## `scripts/measure.mjs`: what is this job?

```
node <skill-dir>/scripts/measure.mjs [path...] [--root <checkout>] [--since "12 months ago"] [--unit-lines <n>] [--top <n>] [--json]
```

Read-only. Reports tracked files and lines split into code, tests, generated, and vendored or built; lines per language; the build, type-check, test, lint and mutation commands the repository declares; test lines per code line and how many units have no test file inside them; the units the code divides into; and the files that changed most often, weighted by size.

Reading it:

- **Toolchain** lists what manifests and CI files declare, as commands to try. Nothing was run. A command may need installing, and a project may build some other way: check the README and CI.
- **Units** are folders that fit `--unit-lines` (default 3,000). A folder that is too large is split along its subfolders; small sibling folders are bundled as `parent/{a,b,c}`; a flat folder that is too large is cut into `folder#1`, `folder#2`; files sitting directly in a split folder are `folder/*`, or `folder/*#1`, `folder/*#2` when they do not fit in one. `OVERSIZED` marks a single file larger than a unit, to be taken in more than one pass. Units are a starting division. Regroup them where a real boundary runs differently, and say so in the record.
- **A unit with no test file inside it** may still be tested from a separate test tree; the line says where such trees are.
- **Hotspots** are where change has been frequent. They are where a better structure pays first, and the first candidates for competing designs.
- Kinds come from paths, names and the first lines of a file. A test folder with an unusual name counts as code; a generated file with no header counts as code. Correct the scope by hand when that matters.
- **Set aside by folder name.** Anything under `build/`, `dist/`, `out/`, `target/`, `vendor/` and the like counts as vendored or built and is outside the units. Source files left out this way are listed by folder. If one of those folders holds the project's own code, the measurement and the record do not cover it: tell the user, and take it by hand.

## `scripts/replay.mjs`: what should a design be judged against?

```
node <skill-dir>/scripts/replay.mjs <path>... [--root <checkout>] [--since "24 months ago"] [--top <n>] [--max-files <n>] [--json]
```

Read-only. For the named folders or files it lists the past changes that touched the most folders and files, how scattered a typical change was, what share of changes also touched code outside the named paths, and which outside files most often changed along with them.

Reading it: the listed changes are the ones the current structure made expensive. Replay each against a proposed design by reading: where would this change land now? Outside files that keep changing with these paths are coupling the imports may not show; read a commit before treating a pair as coupled. Commits touching more than `--max-files` files (default 40) are left out as sweeps. With little history, use a longer `--since` or the changes the user expects.

## `scripts/golden.mjs`: did the output change?

```
node <skill-dir>/scripts/golden.mjs capture <cases.json> [--root <checkout>] [--rev <commit>] [--only <name>] [--with-secrets]
node <skill-dir>/scripts/golden.mjs check   <cases.json> [--root <checkout>] [--rev <commit>] [--only <name>] [--with-secrets] [--json]
```

The cases file is JSON, written by the refactor and kept with its record:

```json
{
  "link": ["node_modules"],
  "setup": "npm run build",
  "scrub": [["took \\d+ ms", "took <time>"]],
  "cases": [
    { "name": "report-basic", "run": "node cli.js report data/sample.csv", "files": ["out"] },
    { "name": "bad-input", "run": "node cli.js report missing.csv" },
    { "name": "from-stdin", "run": "python -m tool.fmt", "stdin": "a,b\n1,2\n", "cwd": "services/fmt", "env": { "LANG": "C" }, "timeout": 60 }
  ]
}
```

`capture` runs every case in a throwaway clone at `--rev` (default HEAD) and writes `<cases>.golden.json` beside the cases file: exit code, stdout, stderr, and a content hash of each listed file or folder. `check` runs the same cases on the working tree as it is now, uncommitted edits and new files included, or on `--rev`, and exits 1 if anything differs, naming the case, the stream and the first differing line. Exit 3 means nothing has been captured. The code tested is the checkout the command runs in, or `--root`, wherever the cases file is kept: a worker in its own worktree runs `check` there against cases the coordinator keeps in the main checkout, and the first line of the report names the checkout that was tested.

Using it well:

- Capture at the starting commit, then run `check --rev <that commit>` once. If the same commit differs from itself, the cases are not repeatable: pin the clock, the random seed, the locale or the ordering in the command, or add a `scrub` pattern for a value that cannot matter. Never scrub a value the refactor could change.
- Cover failure as well as success: bad input, missing files, each error a caller might parse. A command that exits non-zero is recorded as its behavior.
- `link` shares installed dependencies (`node_modules`, `.venv`, `vendor`) into the clone. `setup` builds what the cases need.
- A case added later is reported as not captured; capture it at the starting commit with `--only <name> --rev <starting commit>`.
- A captured case that is no longer in the cases file fails a full check as `NO LONGER RUN`. Put it back. If the case is truly obsolete, capture again at the starting commit and write down why it went.
- Output over 4 MB is kept as a digest of the cleaned text, and output that is not text as a digest of its bytes, so a difference in either is reported without its first differing line. Binary output is not cleaned: keep paths and clocks out of it.
- Environment variables whose names look like credentials (tokens, keys, passwords, database addresses) are withheld from the commands, so a case cannot reach a live database or service by accident. Pass `--with-secrets` only when a case needs them and the user has agreed; their values are then taken out of what is kept.
- The commands still run with your permissions and network. The clone protects the checkout, not the machine or anything the commands reach by other means.
- Only what the cases exercise is protected. Check adequacy the same way as for tests: break the code on purpose and see a case differ.

## `scripts/record.mjs`: the campaign record

```
node <skill-dir>/scripts/record.mjs init   <folder> [path...] [--base <commit>] [--unit-lines <n>]
node <skill-dir>/scripts/record.mjs set    <folder> <unit> [--state todo|doing|reshaped|left|deferred|out] [--proof run|checked|read|none]
                               [--how <text>] [--branch <name>] [--commit <sha>] [--found <text>]... [--left "<file>: <reason>"]...
                               [--left-rest <reason>] [--adopt <file or folder>]...
node <skill-dir>/scripts/record.mjs stage  <folder> target|between|sweep --state done|stopped --how <text>
node <skill-dir>/scripts/record.mjs decide <folder> <text>
node <skill-dir>/scripts/record.mjs show   <folder> <unit>
node <skill-dir>/scripts/record.mjs status <folder> [--json]
node <skill-dir>/scripts/record.mjs check  <folder>
```

`init` writes `record.json` and `RECORD.md` into the folder, listing every tracked code and test file at the starting commit in exactly one unit. `set` records a verdict: a reshaped unit needs `--proof` and `--how` (what was run or checked); a unit left, deferred or out needs `--how` (the reason). `--found` notes something that looks wrong and was kept. `--left` gives the reason one file in a reshaped unit was not touched; `--left-rest` gives one reason to every file of the unit that has not changed and has none, for when the same reason is true of all of them. `--adopt` gives the unit a file or folder created since the record began. A unit name that holds braces, `*` or `#` (`"src/{a,b}"`, `"src/*"`) needs quotes, or the shell rewrites it. `decide` appends to the decisions log. `show` prints one unit and its files for the worker taking it.

A record also holds three stages that are not a unit: `target` (the design, chosen by competition and piloted), `between` (the pass between units) and `sweep`. `stage` settles one as `done`, with what was done and what showed it, or `stopped`, with why and where it stands. A record of one unit starts with `between` and `sweep` stopped, since nothing lies between units.

`status` compares the record with Git and reports: units not yet decided; a unit marked reshaped whose files did not change; a unit marked left or todo whose files did change; code files that belong to no unit, which `--adopt` assigns; and files in reshaped units that neither changed nor have a reason. A new file inside a unit's folder already belongs to it, and new code counts whether or not it is staged yet. A recorded commit that is not in the current branch's history is listed as worth a look and does not fail the check, because a squash or a rebase lands the same work under a new commit; record the commit that landed. `check` is the same report and exits 1 while anything is open, an unsettled stage included. When it passes with a stage stopped it says which, and the report to the user leads with that. That exit code, not a feeling of completeness, is what "every unit has a verdict" means.

`RECORD.md` is rewritten from `record.json` on every change; go through the script. File lists and counts come from Git and are exact. States, grades and reasons are what was entered: the script cannot tell whether a comparison was really run, so enter only what was.
