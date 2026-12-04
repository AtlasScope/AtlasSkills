# Ready: is this change safe to ship

The question is whether the commits on this branch can go out, what they could break, and what has and has not been checked. The answer is a judgment with evidence under it. It ends in "ready", "ready once these are done", or "not ready", and never in "looks good".

## Steps

1. **Fix the comparison.** Find the branch this merges into. Fetch if the last fetch is old, since the comparison is only as current as the local copy of that branch. Run `node scripts/change.mjs` from the repository (add `--base` when the target is not the default branch, and `--worktree` when the work is not committed yet).
2. **Clear the stoppers first.** Everything under "Needs attention" stops a release until it is fixed or explained: a credential in the change, conflict markers, a focused test, an edited migration, a schema change that removes or tightens data. Do not weigh these against deadlines.
3. **Read the change by risk area.** For each area the script lists, open the files and answer the question in the table below. The script sorts by path; reading is how you find what a path cannot show, such as a sign-in check that now also accepts an id from the URL, or a price that becomes not-a-number when a new setting is missing. A verdict given from the script's output alone is not a verdict: say for each risk file what its changed lines do. Risk areas come from file paths: a payments file with an unrelated name is not listed under payments, so read the full file list for a change that touches money or sign-in.
4. **Establish what was tested.** List each check with its evidence. Running a project's test, type or lint command runs whatever the change put in those files, with your access to this machine. So first read what the command will run: the script entry, and any test, config or setup file the change touched. If the work is their own, run the commands. If any of it came from someone else (a contributor's branch, a fork, a pull request you did not write), do not run it here: report the checks as not run, point to the CI result for those commits if there is one, and run locally only on the user's go, in a throwaway copy with no credentials in its environment. Record the command, the result and the commit it ran on. A check you did not run and cannot point to is "not run".
5. **Name what is untested.** Compare the changed behaviour with the checks. Whatever no check exercised goes in the answer by name: "the refund path has no test and was not tried by hand".
6. **Plan the undo before the release.** Say in one line how this would be rolled back and what a rollback would leave behind. If the honest answer is "it cannot be", say that now.
7. **Give the verdict** in the shape SKILL.md sets out.

## Questions by risk area

| Area | Ask |
|---|---|
| Database schema and migrations | Does the old version of the app still work against the new schema while the deploy is in progress? Is anything removed, renamed or made required? How long does it lock a large table? Can it be reversed, and does reversing lose data? |
| Sign-in, sessions and permissions | Who can now do something they could not before, and who has lost access? Are existing sessions still valid? Is the check on the server, or only hidden in the interface? |
| Payments and pricing | Can a person be charged twice, charged the wrong amount, or given something without paying? What happens on retry and on a webhook arriving twice or out of order? Was it tried in the provider's test mode? |
| Configuration, infrastructure and deploy | Does every new setting exist in each environment before the code that reads it? Does the change alter what runs in CI or how a deploy happens? |
| Dependency manifests and lockfiles | Did the lockfile change with the manifest? Is any upgrade a new major version, which is where a publisher may break things? Run `deps.mjs` when dependencies changed. |
| Public interface | Do existing callers keep working: older app versions, other services, saved links, integrations? |
| Generated or vendored files | Were they rebuilt from the changed source, or edited by hand? |

## Reading the script's other lines

- **Environment variables the base does not mention.** Each must exist wherever the code runs before it is live. This is one of the most common ways a tested change fails in production, because the developer's machine has the setting.
- **Source changed, no test changed.** Existing tests may cover it. Say which do, or say none do.
- **Tests shrank, or a test was switched off.** Sometimes right. The pull request must say why.
- **Base has moved.** What was tested is the branch without the newer commits. Update the branch and run the checks again when the newer commits touch the same areas.
- **Uncommitted or untracked files.** What ran locally included them. What ships does not.
- **Large change.** The limit is a convention. The point is that a reviewer cannot hold it all, and a rollback takes everything back together. Offer a split when the parts can ship separately.

## What the instrument cannot tell you

It cannot tell whether a test ran, whether the code is correct, or what an oddly named file does. It reads paths and added lines. Treat an empty report as "nothing of the kinds it looks for", and say so.
