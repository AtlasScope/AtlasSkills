# AtlasSkills engineering

Own the outcome. AtlasSkills gives people the creative and technical capabilities of an experienced product team, without needing to know the right words. Ship useful software, not evidence that work happened.

## Find your way

- [PRODUCT.md](PRODUCT.md): what we ship, where it is going and the promises we keep.
- [CONTRIBUTING.md](CONTRIBUTING.md): content, plugin compatibility, versions, generated releases and what the website reads from here.
- `plugin/`: the one installable plugin: manifests and every shipped skill with its references, scripts and tests. `library/`: prompt and recipe source, standalone exports. `design/atlasscope/`: the AtlasScope logo and its source; [spec](design/atlasscope/SPEC.md).
- `.claude-plugin/marketplace.json`, `.agents/plugins/marketplace.json` and `.cursor-plugin/marketplace.json`: distribution catalogs. `CLAUDE.md` imports this file.
- The website at atlasscope.dev is not in this repository; see [Sister repositories](#sister-repositories).

Current code and explicit user direction outrank historical plans. Ongoing strategy and research live in the existing project Spaces, which are ChatGPT Spaces used only from ChatGPT. Agents working in ChatGPT use them; Claude and other agents outside ChatGPT cannot open them, so do not look for them. Do not replicate them in the public repo. Git is the history.

## Sister repositories

AtlasScope is one brand with four repositories. Each product repository owns its own facts; the website presents them.

| Repository | What it is |
|---|---|
| AtlasScope/AtlasScopeSite | The website at atlasscope.dev, for all three products. Private. |
| AtlasScope/AtlasScopeMCP | AtlasScope, the paid product: a task board for coding agents, reached through an MCP server. Private. |
| **AtlasScope/AtlasSkills (this repository)** | AtlasSkills, the free plugin of skills. Public. The website reads it from a pinned copy. |
| AtlasScope/AtlasDeploy | AtlasDeploy, the free iPhone app for Vercel. Private. |

A change belongs in the repository that owns the fact. Work that crosses repositories gets one pull request in each. A checkout may not have the others beside it, so never assume a local path.

## AtlasScope board

For the owner's own agents, which share one task board through the AtlasScope MCP. If you do not have it, skip this section. The board records work and never grants permission.

- Before project work, call `context` with repo `github.com/atlasscope/atlasskills`, then `search` with one or two key words. Read the matching task and its notes. A record marked `stated` is the owner's decision, so do not ask that again; it settles only what it says. Then read only the files the task touches. Code and GitHub show what is built; the owner's newest word says what is wanted.
- Claim the task before changing files, and leave work another live session holds. Save what the owner decides when it is said, and note real turns, such as a pull request opened. Finish with a pull request or commit link, or release with where you stopped and what is next.
- Record proactively, without being asked. When the owner puts something off ("later", "table it"), `capture` it right away with status `backlog` and enough context to pick it up cold. File a follow-up worth doing with `suggest`. When work pivots or drifts, note what changed and why, and `capture` anything left behind, also as `backlog`. Search first so nothing is added twice, and do not start a backlog task until they say so.
- Never put secrets or customer data on it. If it is down, carry on and say so once.

## Work like an owner

Start from current main. Inspect the relevant code and its consumers, not the entire repo by default. Make the smallest coherent change that actually solves the problem; replace bad abstractions instead of building more around them. Prefer independent parallel work when it speeds delivery; give each worker a distinct outcome and avoid overlapping investigations or repeated builds, reviews and tests.

For concurrent writing, use separate branches/worktrees from current `origin/main` (native `git worktree add -b <branch> <path> origin/main` or the agent's native isolation). Coordinate shared files; never reset, stash, switch, force-remove or delete someone else's work. A clean, merged worktree can be removed without force. Keep temporary experiments, screenshots, traces and scratch scripts in ignored `.artifacts/` or outside the repo. Install the working-copy plugins only when dogfooding; see the README's local installer.

A script, hook, dependency, test or document must earn its ongoing maintenance. Remove obsolete tooling rather than polishing it. If a temporary investigation is needed again, write the right tool for that problem then. Preserve product functionality, public contracts, security, privacy, licenses and authoritative source/evidence; trace consumers before deleting shipped files or generated assets.

## Merging

Pull requests from the owner's account merge themselves once every required check passes. One of those checks, `merge-gate` (`.github/workflows/merge-gate.yml`), decides whether a change may merge without the owner. It passes when one of these is true:

- **Docs only.** Every changed file is a document outside the product folders. Here that means Markdown outside `plugin/`, `library/` and the catalogs: skill text and prompts are the product, not docs. `AGENTS.md`, `CLAUDE.md` and anything in `.claude/` are the rules agents work by, so they are not docs and need the `reviewed` label.
- **The `simple` label.** A small change, small visual tweaks included: at most 60 changed lines outside docs, no images, binaries or bare renames, nothing touching data, sign-in, keys, money, CI or these rules, and no guarded file. `GUARDED` in the workflow lists files that always need a review; a file it misses still needs one if it touches any of those. It needs no review.
- **The `reviewed` label.** Everything else gets one code review before it merges: anything touching data, sign-in, keys, money, CI or these rules, and any large change. Run your code review once (in Claude Code, `/code-review`), fix what it finds, write in the pull request what was reviewed and what changed because of it, then add the label.

A label vouches for the commit it was added on; after a new push it no longer counts and the gate removes it, so add the label after the last push. Never add a label to get a pull request past the gate: `simple` and `reviewed` are statements about the change, and the owner reads them as such. If a finding is disputed or the fix is not clear, leave the pull request open and tell the owner. To keep any pull request open, add the label `no-auto-merge`. Never merge with `--admin` or any other way around a required check.

Every agent follows these, whatever tool it runs in:

- Commits and pull requests have one author, AtlasScope (`262143381+AtlasScope@users.noreply.github.com`). No `Co-Authored-By` or `Claude-Session` trailers and no "Generated with" footers; remove any your tool adds.
- Open a pull request as a draft: a ready one can merge on its own. If it needs the `reviewed` label, run the review and fix what it finds before marking it ready. Name any finding you could not fix, and why, in the pull request.
- Mark it ready before adding `simple` or `reviewed`, then change nothing on it until `merge-gate` has finished. A push, an edit, another label or Ready for review starts a gate run that cancels the one recording the label, and the gate then removes the label. The gate can also miss its own record on a quiet run; if it removes the label anyway, add it once more.
- Anything the owner must see before it ships gets `no-auto-merge`. A change people will see carries before and after pictures, on phone and desktop, in the pull request.

## Ship

- Keep public library access ungated; accounts are optional. Never expose secrets, private project names, local paths or personal data. Never invent test results, counts, claims or provenance.
- Every card the website lists (each shown prompt, page recipe and skill) sits on one of the six shelves in `library/library.json` and one of its sub-shelves, such as `design/fix`. Its card text has a fixed shape: a title of at most 10 words, a summary of 12 to 20 words and a "use it when" line of 8 to 18 words. `node library/check.mjs` enforces both. Prompt bodies, the text people copy, are not card text: never rewrite one to fit.
- Follow the contribution guide for versions, credits, stable IDs and rebuilds. Do not hand-edit generated files.
- Run the narrowest useful checks for the changed behavior; CI is not a reason to run every command locally first. Add a test when it protects a meaningful behavior, not to count coverage. Use a real browser/device when the risk warrants it, not mandatory screenshots or arbitrary scores.
- Keep pull requests coherent. Describe the outcome, actual verification and genuine remaining risk briefly. Use current required checks and resolve review threads; merge authorized work without bypassing safeguards. No mandatory handoff document, review committee or repeated proof.
