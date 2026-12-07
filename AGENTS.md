# AtlasSkills engineering

Own the outcome. AtlasSkills gives people the creative and technical capabilities of an experienced product team, without needing to know the right words. Ship useful software, not evidence that work happened.

## Find your way

- [PRODUCT.md](PRODUCT.md): what we ship, where it is going and the promises we keep.
- [CONTRIBUTING.md](CONTRIBUTING.md): content, plugin compatibility, versions, generated releases and what the website reads from here.
- `plugin/`: the one installable plugin: manifests and every shipped skill with its references, scripts and tests. `library/`: prompt and recipe source, standalone exports. `design/atlasscope/`: the AtlasScope logo and its source; [spec](design/atlasscope/SPEC.md).
- `.claude-plugin/marketplace.json`, `.agents/plugins/marketplace.json` and `.cursor-plugin/marketplace.json`: distribution catalogs. `CLAUDE.md` imports this file.
- The website at www.atlasscope.dev is not in this repository; see [Sister repositories](#sister-repositories).

Current code and explicit user direction outrank historical plans. Use the existing project Spaces for ongoing strategy and research when accessible; do not replicate them in the public repo. Git is the history.

## Sister repositories

AtlasScope is one brand with four repositories. Each product repository owns its own facts; the website presents them.

| Repository | What it is |
|---|---|
| AtlasScope/AtlasScopeSite | The website at www.atlasscope.dev, for all three products. Private. |
| AtlasScope/AtlasScopeMCP | AtlasScope, the paid product: a task board for coding agents, reached through an MCP server. Private. |
| **AtlasScope/AtlasSkills (this repository)** | AtlasSkills, the free plugin of skills. Public. The website reads it from a pinned copy. |
| AtlasScope/AtlasDeploy | AtlasDeploy, the free iPhone app for Vercel. Private. |

A change belongs in the repository that owns the fact. Work that crosses repositories gets one pull request in each. A checkout may not have the others beside it, so never assume a local path.

## Work like an owner

Start from current main. Inspect the relevant code and its consumers, not the entire repo by default. Make the smallest coherent change that actually solves the problem; replace bad abstractions instead of building more around them. Prefer independent parallel work when it speeds delivery; give each worker a distinct outcome and avoid overlapping investigations or repeated builds, reviews and tests.

For concurrent writing, use separate branches/worktrees from current `origin/main` (native `git worktree add -b <branch> <path> origin/main` or the agent's native isolation). Coordinate shared files; never reset, stash, switch, force-remove or delete someone else's work. A clean, merged worktree can be removed without force. Keep temporary experiments, screenshots, traces and scratch scripts in ignored `.artifacts/` or outside the repo. Install the working-copy plugins only when dogfooding; see the README's local installer.

A script, hook, dependency, test or document must earn its ongoing maintenance. Remove obsolete tooling rather than polishing it. If a temporary investigation is needed again, write the right tool for that problem then. Preserve product functionality, public contracts, security, privacy, licenses and authoritative source/evidence; trace consumers before deleting shipped files or generated assets.

## Ship

- Keep public library access ungated; accounts are optional. Never expose secrets, private project names, local paths or personal data. Never invent test results, counts, claims or provenance.
- Follow the contribution guide for versions, credits, stable IDs and rebuilds. Do not hand-edit generated files.
- Run the narrowest useful checks for the changed behavior; CI is not a reason to run every command locally first. Add a test when it protects a meaningful behavior, not to count coverage. Use a real browser/device when the risk warrants it, not mandatory screenshots or arbitrary scores.
- Keep pull requests coherent. Describe the outcome, actual verification and genuine remaining risk briefly. Use current required checks and resolve review threads; merge authorized work without bypassing safeguards. No mandatory handoff document, review committee or repeated proof.
