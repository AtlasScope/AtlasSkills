# Live: confirm a release went out and works

Three separate claims, proved separately and in order. Stop at the first one that fails and report that.

## Merged

The change is on the branch releases come from.

- Evidence: the pull request's merged state and merge commit, or the commit reachable from that branch after a fetch.
- A squash merge creates a new commit id. Compare by pull request, not by the branch's old commits.
- Check the required checks ran on the merge result, not only on the branch before it was updated.

## Live

The release reached the place users use.

- Evidence: the host's own deployment record for production naming this commit, with a finished state. Use the host's command-line tool or connector; a preview or staging deployment does not count. When neither is reachable, the host often reports back to GitHub: read the merged commit's statuses and check runs (`gh api repos/OWNER/REPO/commits/SHA/status` and `.../check-runs`), since a host's status links its own deployment record even when the repository's deployments list is empty. Say that this is the host's report to GitHub, not its production list.
- Where the product exposes its own version (a version endpoint, a build id in a page or header, a release tag), read it from the live address and compare it with the merged commit.
- Check everything the release needed besides code: migrations applied, new settings present in production, background workers and scheduled jobs restarted on the new version, cached pages refreshed.
- A deploy that is queued, building, cancelled, or finished for a different commit is not live. Say which.

## Verified

The changed behaviour was seen working where users use it.

1. Name the one or two behaviours this release changed. Verify those, not the home page.
2. Exercise them on the live address the way a user would. Read-only checks need no go. Anything that creates data, sends a message or charges money on production needs the user's go and a way to clean up; prefer a test account or the provider's test mode.
3. Look for harm next to the change: the error log or error tracker since the deploy time, the rate of failed requests, a job queue backing up. Compare with the period before.
4. Check one thing that should not have changed.
5. Record what was checked, where, when, and what came back. That record is the evidence for "verified".

If it cannot be exercised (no access, no safe way to test a payment), the state stays "live, not verified" and the answer says what would verify it and who can do that.

## Watching afterwards

Problems often appear only under real traffic or on the next scheduled job. Say what to watch and for how long, in terms of things they can see: the error tracker, a support inbox, a daily job's next run. Offer to look again at a named time. Do not set up a schedule unless they ask.

## When something is wrong

Say it first and plainly, with what users are seeing. Then move to the `undo` job. Do not start fixing forward on production without asking; the choice between rolling back and fixing forward is theirs, and `references/undo.md` sets out how to put it.
