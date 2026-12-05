# Undo: roll a release back

Users are affected, so speed matters, and so does not making it worse. The order is: stop the harm, say what is still wrong, then fix properly.

## Look before choosing

Run `node scripts/revert.mjs <commit or #PR>` first. It reports, without changing anything, whether a revert of that commit conflicts on the branch and where, which later commits changed the same files, and the migrations, version lines, lockfiles and generated files in it. Do not trial the revert in the user's working tree.

## Decide between rolling back and fixing forward

Recommend rolling back unless one of these holds:

- The release included a data change the old code cannot run against (a removed column, a changed format). Rolling back the code would break more.
- The fault is a missing setting or a one-line error with an obvious, checkable fix that is faster than a rollback.
- The old version has the worse problem (the release was itself a security or data fix).

Put it as one recommendation with its trade-off and one question. Do not present a menu.

## Ways to undo, smallest first

| Undo | What it does | What it leaves |
|---|---|---|
| Turn the feature flag off | Hides the behaviour without a deploy | The code and any data it already wrote |
| Switch the feature off in code | When there is no flag and later work built on it (`revert.mjs` shows conflicts or many later commits), a small change that closes its entry points, shipped like a revert | The code, its tables and its data, ready to switch back on |
| Redeploy or promote the previous build on the host | Puts the last good version back in minutes | The main branch still contains the bad change, so the next deploy brings it back unless it is reverted too |
| Revert the commit or pull request | A new commit that reverses the change, shipped the normal way | Runs through CI, so it is slower; history keeps both commits |

Use the host's rollback first when it exists, then revert on the branch so the two agree. Never undo by resetting a shared branch or force-pushing: it removes other people's work and breaks every other copy.

## Reverting correctly

- `git revert` records new commits that reverse earlier ones and needs a clean working tree. It does not delete history.
- Reverting a merge commit needs the mainline parent named (`-m 1` for the branch that was merged into). Git then treats that merge's changes as unwanted for good: merging the same branch again later brings nothing back until the revert is itself reverted. Tell the user this at the time, and write it in the revert's message.
- On GitHub, reverting a merged pull request creates a new pull request that reverses the merge commit. That pull request must itself be merged to finish.
- A revert can conflict when later commits touched the same lines. Resolve it by restoring the old behaviour, and say that the revert was not clean. Name each later commit whose work the revert also takes out, and what of it was kept.
- **Migrations stay.** A revert deletes the migration files the commit added, but where they ran the schema is still there, and a later migration may build on them. Keep the files. Dropping the tables or columns is a new migration and a decision about the data that the user makes.
- **Versions go forward.** Where the repository versions its releases, a revert sets the version back, and installed copies never update to a lower one. Raise it past the current version in every place the repository keeps it.
- **Generated files and lockfiles are rebuilt** with the repository's own commands from the reverted source, never merged by hand. Then run its offline checks on the result.

## What a rollback does not undo

Say each that applies before running anything:

- **Schema and data.** Migrations stay applied. Rows written in the new shape stay. Reversing a migration can lose data written since.
- **Things sent.** Emails, notifications, webhooks, charges and refunds have happened.
- **Settings.** Environment variables, feature flags, DNS and provider dashboards are not in the commit.
- **Other systems.** Caches, search indexes, queued jobs and mobile apps already installed keep the new behaviour or the new data.
- **Secrets.** A credential exposed by the release is still exposed. It needs rotating whatever happens to the code.

## Steps

1. State what is broken, for whom, since when, and the commit or deploy that introduced it. Use the host's deployment list and the merge history.
2. Give the recommendation and the list of actions with what each leaves behind. Wait for the go. Redeploying, reverting on the main branch, merging the revert and changing a flag are all actions under gate 1.
3. Run them in order. After each, check it took effect.
4. Verify the old behaviour is back using the `live` job's method. The state is then "rolled back and verified", or "rolled back, not verified" with what is missing.
5. Report what is still wrong after the rollback (the list above), and what they need to do: rotate a key, tell affected users, refund.
6. Leave the proper fix for a separate change that goes through `ready`. If they want to know why it got through, that is a retrospective: `/method retro` in the working-style kit, if it is installed.
