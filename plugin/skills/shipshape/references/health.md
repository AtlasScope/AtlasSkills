# Health: what has piled up in a project

A health check answers three questions: what needs attention now, what can wait, and what would be safe to clean up. It reports. Cleaning up is a separate step that takes one go for a named list.

## What is due

With no focus named, decide which checks are worth running from what changed, and say which you ran and which you skipped and why.

| Check | Due when | Run |
|---|---|---|
| Repository | Always quick enough to run. Add the history scans when they have not been run on this repository before, or when a secret or a large file may have been committed. | `node scripts/repo.mjs` (`--no-history` for the quick form) |
| Dependencies | A manifest or lockfile changed since the last check, a release is near, or it has been more than a few weeks. New advisories appear without the project changing, so time alone makes this due. | `node scripts/deps.mjs`, then `--online` |
| CI | A workflow file changed, CI feels slow or unreliable, or people have started re-running failures. | `node scripts/ci.mjs`, then `--online` or `--runs` |

Fetch before the repository check. `--online` on any script reads from outside services; on `deps.mjs` it sends the public package list to OSV and the npm registry. Use it when the job needs what only it can show, and say what it sends.

## Order of attention

1. **Exposed secrets**, in the current files or in history. Rotation is the user's to do and comes before anything else, including cleanup. Only after rotation is rewriting history worth discussing, and it has heavy side effects: every commit id changes, other copies and open pull requests break, and copies that already exist elsewhere keep the secret.
2. **Failing on the main branch now.** Nothing else in CI matters until the main branch is green.
3. **Known vulnerabilities in locked versions.** Direct dependencies first. For each, say whether a fixed version exists and whether reaching it means a new major version. Whether the vulnerable code is used by this project is a question to answer by reading, and worth answering before an urgent upgrade.
4. **Lockfile and manifest out of step, or no lockfile.** Installs are not repeatable until this is fixed.
5. **Unsafe CI settings**: a privileged trigger that runs pull request code, outsider-controlled text in a script, third-party actions on movable tags, no token permissions.
6. **Work that could be lost**: branches that exist only on this machine, dirty worktrees, old stashes.
7. **Hollow checks and flaky runs**: failures recorded as passes, tests that pass on a re-run.
8. **Everything that is only untidy**: merged branches, missing worktree folders, tracked junk, dead configuration, slow jobs, duplicate versions.

Untidy does not mean left out. Report every CI finding, including a missing job timeout, no cancellation of superseded runs (concurrency) and no dependency cache, in one line each under a lower heading of the answer. They do not change the verdict.

## Reading the repository report

- **Branches with nothing the default branch lacks** and **branches whose every commit has a matching change** can go. **Merged through a pull request at exactly this commit** (needs `--online`) can go.
- **Remote copy deleted** is the dangerous group. Do not propose deleting these on that evidence. Check the pull request, or diff the branch against the default branch and read what is unique.
- **Only on this machine**: propose pushing or deciding, not deleting.
- **Worktree record with a missing folder**: pruning the record loses nothing. **Dirty worktree**: never remove; git refuses unless forced, and forcing is not offered.
- **Tracked but ignored**: the fix is to stop tracking the file and keep it on disk. Check nothing reads it from the repository first.
- **Dead configuration** entries are guesses from what is on disk. Confirm each before proposing removal: search for the tool in scripts and CI.
- **Large files** stay in every clone after deletion. Removing them from history is a history rewrite with the side effects above; usually the right advice is to stop adding more.
- **No licence** matters when the repository is public or shared. With `--online` the script reads whether GitHub reports it as private.

## Reading the dependency report

- **Disagreement between lockfile and manifest** is first. An install that requires them to match will stop.
- **Outside the registry** packages are invisible to vulnerability lookups and are never sent anywhere. Read where each comes from.
- **Long unreleased** is not the same as abandoned. A small finished library can be quiet for years. Check the repository for unanswered security reports before calling it abandoned.
- **Behind by a major version** is planned work. Under Semantic Versioning a major version is where a publisher may make incompatible changes, so read the release notes before upgrading.
- **Deprecated** carries the publisher's own message; quote it.
- Upgrades are changes like any other. Propose them as a branch that goes through `ready`. Never upgrade on the default branch as part of a health check.

## Reading the CI report

- Workflow findings carry `file:line`. Open the line before repeating a "possible" finding.
- **Flaky** means the same commit got both results, or a run passed only on a re-run. A re-run uses the same commit, so a different result points at the test or the environment. Finding which test needs the run logs.
- **Slow** is wall-clock time and includes waiting for a machine. Look at the largest job before proposing caches.
- A workflow file the script could not read is listed as unread. Read it yourself; do not report it as clean.

## The cleanup list

End with one numbered list, grouped as: loses nothing; needs a decision; do not touch. Each line names the exact thing and the evidence. Deleting branches (local or remote), removing or pruning worktrees, dropping stashes, untracking files and removing configuration all wait for their go. After the go, do them in order, and run `repo.mjs` again to show the before and after counts.
