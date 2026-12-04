# Sources

Each source below was opened and read while this skill was written (December 2026). What it is used for is stated next to it. Anything the skill says that is not tied to a source here is practical reasoning, and the last section lists what was written from working knowledge without a primary source to hand.

## Git

| Source | Used for |
|---|---|
| [git-diff](https://git-scm.com/docs/git-diff) | `A...B` compares from the merge base; `--numstat` shows `-` for binary files; `-z` gives unquoted paths; `-M` finds renames. The basis of the change summary. |
| [git-for-each-ref](https://git-scm.com/docs/git-for-each-ref) | `%(upstream:track)` prints `[gone]` when the upstream ref is missing; `--merged` lists refs whose tips are reachable from a commit. |
| [git-cherry](https://git-scm.com/docs/git-cherry) | Marks commits that have an equivalent upstream, compared by their diff, which is how rebased and cherry-picked branches are recognised. |
| [git-worktree](https://git-scm.com/docs/git-worktree) | The `list --porcelain -z` format; `prunable` records; `remove` refuses a worktree that is not clean unless forced. |
| [git](https://git-scm.com/docs/git) | `--no-optional-locks`, used so that reading status never rewrites the index. |
| [git-ls-files](https://git-scm.com/docs/git-ls-files) | `-c -i --exclude-standard` lists tracked files that match an ignore rule. |
| [gitignore](https://git-scm.com/docs/gitignore) | Files already tracked are not affected by ignore rules; `git rm --cached` stops tracking one. |
| [git-check-ignore](https://git-scm.com/docs/git-check-ignore) | `--no-index -q` and its exit status, used to ask whether a path would be ignored. |
| [git-revert](https://git-scm.com/docs/git-revert) | A revert records new commits and needs a clean tree; reverting a merge needs `-m` and makes later merges of the same branch bring nothing back. |
| [git-merge-tree](https://git-scm.com/docs/git-merge-tree) | `--write-tree` merges without touching the index or working tree; `--merge-base` sets the base, which makes a revert trial possible; `--name-only` lists conflicted paths; exit status 1 means conflicts. |
| [git-commit](https://git-scm.com/docs/git-commit) | The summary line of no more than 50 characters, the blank line, and the title rule. |

## GitHub

| Source | Used for |
|---|---|
| [Secure use reference](https://docs.github.com/en/actions/reference/security/secure-use) | Pinning actions to a full commit SHA; tags can be moved; pass untrusted values through an environment variable; least-privilege token permissions; privileged triggers must not check out untrusted code; secrets never in workflow files. |
| [Script injections](https://docs.github.com/en/actions/concepts/security/script-injections) | Which `github` context values an outsider can set (those ending in body, default_branch, email, head_ref, label, message, name, page_name, ref, title). |
| [Workflow syntax](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax) | `timeout-minutes` defaults to 360; `continue-on-error`; `concurrency` and `cancel-in-progress`; `permissions`, including that naming any permission sets the rest to none; push with no branch or tag filter runs for both. |
| [Actions limits](https://docs.github.com/en/actions/reference/limits) | A job on a GitHub-hosted runner can run for up to 6 hours. |
| [Re-running workflows and jobs](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/re-run-workflows-and-jobs) | A re-run uses the same commit and ref, which is why a different result on a re-run points at the test or the environment. |
| [About large files on GitHub](https://docs.github.com/en/repositories/working-with-files/managing-large-files/about-large-files-on-github) | Warning above 50 MiB, block above 100 MiB. |
| [Licensing a repository](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/licensing-a-repository) | With no licence, default copyright applies and nobody else may reproduce, distribute or adapt the work. |
| [Removing sensitive data from a repository](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository) | Revoke or rotate first; the side effects of rewriting history; copies elsewhere keep the data. |
| [Reverting a pull request](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/incorporating-changes-from-a-pull-request/reverting-a-pull-request) | Reverting creates a new pull request that must itself be merged. |
| [Linking a pull request to an issue](https://docs.github.com/en/issues/tracking-your-work-with-issues/using-issues/linking-a-pull-request-to-an-issue) | Closing keywords work only when the pull request targets the default branch. |
| [About authentication to GitHub](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/about-authentication-to-github) | The token prefixes `ghp_`, `github_pat_`, `gho_`, `ghu_`, `ghs_`, `ghr_`. |
| [gh run list](https://cli.github.com/manual/gh_run_list) and [gh pr list](https://cli.github.com/manual/gh_pr_list) | The flags and JSON fields the `--online` options request. The field lists were also read from the installed `gh`. |

## Packages

| Source | Used for |
|---|---|
| [package-lock.json](https://docs.npmjs.com/cli/v11/configuring-npm/package-lock-json) | Lockfile versions 1 to 3; the `packages` map and its root entry; `resolved`, `integrity`, `link`, `dev`, `inBundle`, `hasInstallScript`. The page documents no "deprecated" field, so deprecation is read from the registry only. |
| [npm ci](https://docs.npmjs.com/cli/v11/commands/npm-ci) | Exits with an error when the lockfile and `package.json` do not match; never writes to either. |
| [npm registry: package metadata](https://github.com/npm/registry/blob/main/docs/responses/package-metadata.md) | `GET /{package}`; `dist-tags.latest`; `time` per version (full document only); the per-version `deprecated` message. |
| [OSV: POST /v1/querybatch](https://google.github.io/osv.dev/post-v1-querybatch/) and [GET /v1/vulns/{id}](https://google.github.io/osv.dev/get-v1-vulns/) | The batch query by package name, ecosystem and version; results in input order holding ids only; `next_page_token`; the per-advisory record. |
| [OSV schema](https://ossf.github.io/osv-schema/) | Ecosystem names `npm`, `PyPI`, `crates.io`; normalised PyPI names; `withdrawn`; `introduced`, `fixed` and `last_affected` events. |
| [Semantic Versioning 2.0.0](https://semver.org/spec/v2.0.0.html) | A major version is where incompatible changes are allowed; major version zero may change at any time. |

## Not tied to a primary source

- The key shapes for AWS, Stripe, Slack, Google, npm, OpenAI and Anthropic credentials in the scanner are written from working knowledge of those formats. Only the GitHub prefixes were checked against documentation.
- The readers for `yarn.lock`, `pnpm-lock.yaml`, `Cargo.lock`, `uv.lock`, `poetry.lock` and `requirements.txt` were written from the shape of real files, then checked against real lockfiles. Their format documentation was not read.
- The `database_specific.severity` label shown beside an advisory is present on GitHub-sourced OSV records observed in live responses; it is not in the OSV page read here, and the script shows it only when it is there.
- The thresholds (30 days, 5 MiB, 500 lines and 30 files, 10 minutes, 2 years, one failure in five) are conventions chosen for this skill. No source sets them.
- The methods in `ready.md`, `live.md` and `undo.md` beyond the cited git and GitHub behaviour are practical reasoning about releases.
