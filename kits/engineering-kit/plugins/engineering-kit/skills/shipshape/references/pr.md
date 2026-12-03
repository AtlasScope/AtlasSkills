# PR: the commit and the pull request, written honestly

The reader of a pull request decides whether to merge on what it says. So it states what changed, why, what was checked and what was not, in that order, and claims nothing that was not seen.

## Before writing

1. Run `node scripts/change.mjs`. Anything under "Needs attention" is fixed or explained before a pull request is opened. A credential in the change is removed from the commits and reported to the user for rotation; it is never described in the pull request.
2. Check the branch is not the default branch. If it is, create a branch first.
3. Read the target repository's rules for branch names, commit format, pull request templates and required checks, and follow them over anything here.

## The commit

- The first line says what the change does, as a short summary; git's own documentation suggests no more than 50 characters, then a blank line, then the body. Git treats everything up to the first blank line as the title.
- The body says why, and anything a later reader could not get from the diff: the constraint, the alternative rejected, the thing deliberately left out.
- One purpose per commit. Fold work-in-progress and fixup commits into the commits they belong to before the branch is shared. After it is shared, leave history alone and add commits.
- Stage named files. Never stage everything in a folder that holds untracked files you have not read.
- Do not commit generated output the repository rebuilds, environment files, or anything `change.mjs` lists as a credential.

## The pull request

Use the repository's template when it has one. Otherwise:

```text
<Title: what changes for the person using the product, or the plain technical change>

What changed
<Two to five lines. Behaviour first, then mechanism.>

Why
<The problem or request. Link the issue.>

Checked
- <command or check>: <result>, on <commit>
- <what was tried by hand, where>

Not checked
- <each thing no check covered, by name>

Risk and undo
<What could break and for whom. How to roll back, and what a rollback leaves behind.>
```

Rules for filling it in:

- **Checked** lists only what ran and was seen on the commits in this pull request. Give the command. "Tests pass" with no command is not an entry.
- **Not checked** is never empty by default. If everything really was covered, write what covered it.
- Call out, in plain words, every risk-area finding from the change summary: a migration, a new environment variable (name it, and say where it must be set), a changed permission, a dependency moved to a new major version.
- If tests were removed or switched off, say which and why.
- A closing keyword such as "Closes #12" links and closes the issue only when the pull request targets the default branch.
- State sizes and counts from the script, not from memory.
- No praise, no "comprehensive", no claim about quality. The reader judges that.

## Opening it

Pushing the branch and opening the pull request send work off this machine. List both in the action list and wait for their go, unless they asked for the pull request to be opened in this request. Open it as a draft when checks are still running or something in "Not checked" needs doing first. Do not merge it, enable auto-merge, or mark it ready on their behalf without the go. If the repository merges on its own when checks pass, tell them that opening it is in effect a decision to merge.

After opening: report the link, the state of each required check by name, and which of the seven words now applies. "Changed" and "tested locally" are usually where a new pull request stands.
