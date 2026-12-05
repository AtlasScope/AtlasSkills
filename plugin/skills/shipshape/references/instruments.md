# The instruments

Five scripts in `scripts/`. Node only, no packages to install. Each reads the project and prints a report; none writes a file, changes a ref, or runs a command that could. `--json` gives the same report as data. `--help` prints usage. Exit code 0 means it ran, whatever it found; 2 means the input or options were wrong, with the reason on the error stream.

Every report has the same parts: a summary, findings in four groups (Needs attention, Worth a look, Minor, For information), and "Could not check". Each finding has a short id in brackets that is stable across runs and appears as `id` in the JSON. Lists longer than twelve are cut in text and complete in JSON. Anything shaped like a credential is masked before printing, in both forms, down to a public prefix and a length.

Run them from this skill's folder or give the full path to the script.

## Change summary

```text
node scripts/change.mjs [--repo DIR] [--base REF] [--head REF] [--worktree]
                        [--large-lines 500] [--large-files 30] [--json]
```

Compares `--head` (default `HEAD`) with the point where it left `--base`. The base defaults to what `origin/HEAD` names when that branch exists (and origin is not a local folder), then `origin/main`, `origin/master`, local `main`, `master`, the checked-out branch. When it had to fall back, the summary says which and why. This is the same comparison as `git diff base...head`. `--worktree` compares the working tree instead, so uncommitted edits to tracked files are included; untracked files never are, and are counted.

Offline. It reports:

- Files by risk area, from their paths: database schema and migrations; sign-in, sessions and permissions; payments and pricing; configuration, infrastructure and deploy; dependency manifests and lockfiles; public interface; generated or vendored files. A file can be in several.
- Size, with generated and vendored files counted separately.
- Whether tests changed alongside source, whether tests shrank, and tests newly focused or switched off.
- In the added lines: credential-shaped values (reported one level lower when the file is a test or fixture), merge conflict markers, debugger stops, schema statements that remove, rename or tighten, and environment variables that nothing at the branch point mentions.
- An existing migration edited in place; `package.json` dependency lines changed with no lockfile change; binary files of 1 MiB or more; uncommitted and untracked files; how far the base has moved on; commits marked fixup or work in progress.

It cannot see whether any test ran.

## Repository health

```text
node scripts/repo.mjs [--repo DIR] [--stale-days 30] [--large-mb 5] [--max-commits 2000]
                      [--no-history] [--online] [--json]
```

Offline unless `--online`. It reports:

- **Branches**, each sorted by what can be proved: nothing the default branch lacks; every commit has a matching change on the default branch (rebased or cherry-picked, found with `git cherry`); remote copy deleted with commits still unique; only on this machine; unpushed commits; unmerged and older than `--stale-days`. Remote branches already contained in the default branch are listed as of the last fetch.
- **Worktrees**: records whose folder is gone, other worktrees with uncommitted work, clean worktrees on finished branches. **Stashes**, with the oldest.
- **Tracked files**: names that usually hold secrets, files that match an ignore rule but are tracked, machine and editor leftovers.
- **Missing**: `.gitignore`, ignore rules for what the project produces (asked of git, not guessed from the file), a licence, a README.
- **Dead configuration**: two JavaScript lockfiles in one folder; a `package.json` script that runs a file that does not exist; a root config file for a tool no `package.json` lists; another CI service's config beside GitHub Actions workflows; a submodule path that is missing.
- **History** (skipped by `--no-history`): credential-shaped values added in the newest `--max-commits` commits on any branch, with whether each is still in the current files, and marked when the file is a test or fixture; files that usually hold secrets, committed and later removed; files of `--large-mb` or more anywhere in history.

`--online` runs `gh pr list --state merged` to find branches merged through a pull request at exactly their current commit, and `gh repo view` for visibility when there is no licence. Nothing else touches the network.

## Dependency report

```text
node scripts/deps.mjs [DIR] [--online] [--abandoned-years 2] [--max-registry 60]
                      [--max-advisories 40] [--timeout-seconds 20] [--json]
```

Reads `package-lock.json` and `npm-shrinkwrap.json` (lockfile versions 1 to 3), `yarn.lock` (classic and Berry), `pnpm-lock.yaml`, `Cargo.lock`, `uv.lock`, `poetry.lock` and `requirements*.txt`, in the folder and in nested projects. It installs nothing and runs no package code. Other lockfile formats are named under "Could not check".

Offline it reports: the lockfile and `package.json` disagreeing; a manifest with dependencies and no lockfile; more than one package manager's lockfile in a folder; packages from outside the public registry, and any fetched over plain http; registry packages with no integrity hash; packages that run a script on install (where the lockfile records it); open-ended ranges; Python requirements not pinned; packages present in three or more versions.

`--online` adds, and says in its summary how many names it sent:

- **Known vulnerabilities** for every locked version from a public registry, from OSV's batch query, then each advisory's summary and fixed versions. Withdrawn advisories are dropped.
- For direct npm dependencies only, from the npm registry: the locked version deprecated by its publisher, the newest release older than `--abandoned-years`, and the latest version a major ahead.

Packages resolved from git, a tarball, a file path or a private registry are never sent to either service.

## CI report

```text
node scripts/ci.mjs [DIR] [--runs FILE.json] [--online] [--limit 200] [--branch NAME]
                    [--slow-minutes 10] [--json]
```

Offline it reads `.github/workflows/*.yml` and reports, with `file:line`: a credential written into a workflow; a privileged trigger (`pull_request_target`, `workflow_run`) that checks out the pull request's code; outsider-controlled values pasted into a `run` script; `continue-on-error` and `|| true` on checks; third-party actions pinned to a tag or branch; no `permissions` block, or `write-all`; a local action or working directory that does not exist; and, as minor, no `timeout-minutes`, no concurrency group, running on both push and pull request, installing with no cache, GitHub's own actions on tags. It also says when no workflow has a step that looks like a test.

Other CI services' files are noticed and named as not read. A workflow using YAML the built-in reader does not handle (anchors, aliases, tags, several documents) is listed as unread.

Runs come from `--runs FILE.json`, a saved export, or from `--online`. Online it reads the default branch's name (`gh repo view --json defaultBranchRef`, or `--branch`), then for each workflow file runs this, widening `--limit` from 30 to 100 to the cap (default 200) until a passing run is in the window:

```text
gh run list --workflow FILE --branch DEFAULT --limit N --json attempt,conclusion,createdAt,event,headBranch,headSha,startedAt,status,updatedAt,workflowName
```

From runs it reports per workflow: the main branch failing now, as "failing N runs in a row" back to the last pass ("at least N" when the runs read end before one is found; a saved export cannot say, so it always reads "at least" when no pass is in it); one in five or more finished runs failing, over at least five; flaky, meaning a run that passed only on a later attempt or one commit with both a pass and a failure; and slow, meaning the median first-try pass takes longer than `--slow-minutes`. Times run from start to last update and include waiting for a machine. Cancelled and skipped runs count as neither pass nor failure.

## Revert check

```text
node scripts/revert.mjs COMMIT|#PR [--repo DIR] [--onto REF] [--json]
```

Reports what reverting one commit on `--onto` (default `HEAD`) would do. `#N` finds the commit whose message ends "(#N)" (a squash merge) or starts "Merge pull request #N". It reports: the commit not being on the branch; a merge commit, which needs `-m 1`; the files a revert conflicts in, each with the later commits that changed it; every later commit that changed the commit's files; migrations in it, which a revert deletes but does not undo, and later migrations in the same folder; version lines it moved, with the value now; lockfiles and generated files; uncommitted changes in the way.

The trial revert is `git merge-tree --write-tree` with the commit as the base, writing to a temporary object folder that is deleted, so the repository, the working tree and the refs are untouched. It needs git 2.40 or later and says so when it cannot run. It cannot see later code that uses what the commit added without touching its files, or whether the result builds.

## Limits common to all

- Thresholds (30 days, 5 MiB, 500 lines, 10 minutes, 2 years) are conventions chosen here, each changeable by its option. Say so when one decides a finding.
- The credential scan knows common key formats and names that say "secret". It does not find a secret in another shape and cannot tell whether one is still valid.
- "Possible" in a finding means the script inferred it. Check before repeating it as fact.
