# AtlasSkills

AtlasSkills by AtlasScope is a free, open set of skills and prompts for AI coding agents. It ships as one installable plugin, a standalone prompt library, a public website at [atlasscope.dev](https://www.atlasscope.dev), and a read-only MCP server.

It's for people who use Claude Code, Codex, Cursor, or another coding agent and want it to follow a clear method for design, motion, writing, engineering, database, shipping and product work. If you've never used a coding agent before, the site also has an eight-step [first-app guide](https://www.atlasscope.dev/start).

AtlasSkills wrote all 14 of its skills, and none of them needs another plugin. It used to ship skills by other authors too; they are credited under "Inspired by" in [CREDITS.md](CREDITS.md).

## Get one result

In Claude Code:

1. `claude plugin marketplace add AtlasScope/atlasskills` registers the catalog without installing anything yet.
2. `claude plugin install atlasskills@atlasscope` installs the plugin. Start a new session so it loads.
3. Type `/keen` followed by what you need, like `/keen the settings page looks generic, fix the hierarchy`. It names the job it picked and why in one line, then starts.

## What's inside

One plugin, [`plugin/`](plugin/README.md), with 14 commands. Each runs only when you type it, and each runs on your own computer. In Claude Code one check also runs after a file is written or an artifact published, and only on pages an AtlasSkills command made: it says what is missing (the AtlasScope header, a part of a decision page) and stays silent on every other file.

| For | Commands | What they do |
|---|---|---|
| Design | `/keen`, `/studio`, `/motion` | `/keen` gives a product an original look, or finds what is wrong with a screen and fixes it, across 22 jobs from critique and audit to layout, type, colour, words and polish. `/studio` opens a live page for choosing colours, type, buttons and other parts by looking at real options. `/motion` sets up a motion system, storyboards a sequence, builds an animation, and reviews or fixes existing motion using code scans and browser frame captures. |
| Writing | `/write` | Checks, tightens or rewrites prose, with before-and-after numbers and a check that every fact survived. |
| Product | `/experience`, `/traction` | `/experience` has four jobs for how a web app's pages, navigation, URLs and Back button hang together: `diagnose`, `rethink`, `verify` and `walkthrough` (preview). `/traction` works on whether people start, reach the product's value, come back and pay, with scripts that read funnels, retention, A/B tests and landing pages. |
| Engineering | `/engineer`, `/database`, `/shipshape` | `/engineer` understands, diagnoses and fixes difficult codebases with evidence. It also hunts a stubborn bug, works test-first, finds where restructuring pays and records decisions, with a field guide for Swift and SwiftUI code. `/database` picks and runs a read-only PostgreSQL investigation, and reviews a migration for locks, rewrites and data loss before it runs. `/shipshape` says whether a change is ready to ship, confirms a release is live, undoes one and checks a project's health. |
| Working with the agent | `/ceo`, `/recommend`, `/harsh-review`, `/viewport-proof`, `/method` | `/ceo` explains in plain English, `/recommend` makes the call, `/harsh-review` gives direct critique, and `/viewport-proof` checks a screen across sizes. `/method` runs one of seven working methods: a plan interview, a questionnaire for someone else, sourced research, a retro, a plainer second explanation, a guided walkthrough, or a document agents read. |

## Install

### Claude Code

```sh
claude plugin marketplace add AtlasScope/atlasskills
claude plugin install atlasskills@atlasscope
```

There is nothing to configure. The plugin has no install questions, no hooks and no background behaviour.

**Claude Code cloud sessions.** Add this to the repo's `.claude/settings.json`:

```json
{
  "extraKnownMarketplaces": {
    "atlasscope": { "source": { "source": "github", "repo": "AtlasScope/atlasskills" } }
  },
  "enabledPlugins": {
    "atlasskills@atlasscope": true
  }
}
```

### Codex

```sh
codex plugin marketplace add AtlasScope/atlasskills
codex plugin add atlasskills@atlasscope
```

Codex names a plugin's commands with the plugin in front: type `$atlasskills:keen`, `$atlasskills:engineer` and so on, or type `$` and pick from the list. A bare `$keen` is not loaded from a plugin.

### Cursor and any agent that reads Agent Skills

```sh
npx skills add AtlasScope/atlasskills
```

This copies the skill folders into `.agents/skills` in the current project (`npx skills remove --all` removes them). For Cursor, Gemini CLI, or GitHub Copilot, pass `-a cursor`, `-a gemini-cli`, or `-a github-copilot`. Each skill folder is self-contained, so a copied skill works without the rest of the plugin.

### Coming from Agent Kit

AtlasSkills was called Agent Kit until version 4.0.0. The commands are the same; the plugin and its catalog have new names. Remove the old ones and install again:

```bash
claude plugin uninstall agent-kit@agent-kit
claude plugin marketplace remove agent-kit
claude plugin marketplace add AtlasScope/atlasskills
claude plugin install atlasskills@atlasscope
```

In Codex, commands are now `$atlasskills:keen` and so on, in place of `$agent-kit:keen`. Repos that enable `agent-kit@agent-kit` in `.claude/settings.json` should switch to `atlasskills@atlasscope`, as shown above.

### Coming from the five kits

Before version 3.0.0, AtlasSkills was five plugins: `design-kit`, `motion-kit`, `engineering-kit`, `experience-architecture` and `working-style`. Uninstall them and install `atlasskills`. What changed for you:

| Before | Now |
|---|---|
| `/diagnose`, `/rethink`, `/verify`, `/walkthrough` | `/experience diagnose`, `/experience rethink`, `/experience verify`, `/experience walkthrough` |
| `/fix-writing` | `/write` |
| `/design-setup`, `/engineering-setup`, automatic start, the router log | Removed. Every command runs only when you type it |

**What's been tested.** On 3 Dec 2026, version 3.0.0 from a clone, each in a clean configuration:

- Claude Code 2.1.331: marketplace add and plugin install; all 14 skills present in the installed copy, and each of the 14 commands, typed as `/agent-kit:<name>` in a headless session, loaded and answered.
- Codex (codex-cli 0.172.0): marketplace add and plugin add; `$agent-kit:write`, `$agent-kit:experience` and `$agent-kit:keen` each loaded and showed their menus.
- Cursor (cursor-agent 2026.12.02) after `npx skills add -a cursor` (skills 1.10.0): all 14 skill folders copied; `/experience` showed its menu and `/write check` reviewed a sentence.

On 4 Dec 2026, version 3.1.0 from a clone, in headless Claude Code sessions: `/agent-kit:keen audit` on a static page read its page and measuring references when it reached them, measured the page and published its live page; `/agent-kit:engineer hunt` found and fixed a planted bug with tests; `/agent-kit:method ask` wrote a questionnaire and passed its checker.

On 4 Dec 2026, version 3.2.0, on copies of real projects and public data: Shipshape's revert check ran on two repositories; Traction's funnel and retention readers read the UCI Online Retail II and Online Shoppers exports; Database's migration reviewer was hand-checked on 104 findings from real migration folders (96 correct, 6 false alarms, 2 badly explained); Engineer built and tested a native Xcode app from the command line and proved a test-first fix; Keen's new-screen work was compared before and after on three briefs. Traction's experiment reader has not been run on a real experiment, and no signed Xcode build was run.

Installing straight from GitHub on a machine that has never had AtlasSkills, Gemini CLI and GitHub Copilot are documented but untested.

### Working from a local clone

Run `scripts/install-local.sh` on Mac or Linux to point Claude Code, Codex, and Cursor at your local clone so edits show up in your next session without pushing first. Claude Code keeps a copy of the plugin, so rerun the script after editing; it reinstalls only when the clone has changed. It also removes the five old plugins if they were installed from this catalog. For Cursor, the script links skill folders into `~/.cursor/skills`.

### Connect via MCP

You can also connect your agent to the read-only MCP server at `https://www.atlasscope.dev/mcp` to search and read prompts and skills without installing a plugin. See [atlasscope.dev/mcp-setup](https://www.atlasscope.dev/mcp-setup) for client configs.

## AtlasScope

[`atlasscope/`](atlasscope/README.md) is a separate, opt-in tool: one task board shared by every coding agent you run. `npx atlasscope connect` finds Claude Code, Codex and Gemini CLI, signs you in through the browser and adds session hooks and an MCP server, so each session reports itself without spending tokens. Claude Code users can install it as a plugin instead (`claude plugin install atlasscope@atlasscope`). Unlike AtlasSkills, it runs on its own and talks to a hosted service, so it is never part of the `atlasskills` plugin.

## Prompt library

[`library/dist/prompt-library.html`](library/dist/prompt-library.html) is a single self-contained HTML page. It opens on "What's wrong?", a short list of plain problems that each point to up to three things to try, and sorts everything else into AtlasSkills' areas (Design with Keen, Motion, Bugs and speed, Data and so on). Copying a prompt gives the agent everything it needs, including what it may change and what to bring back. You can:

- Open it in a browser or in the side browser in Codex or Cursor.
- Upload it as a Claude artifact.
- Read [`library/dist/prompt-library.md`](library/dist/prompt-library.md) as a plain Markdown cheat sheet.

The data lives in [`library/library.json`](library/library.json), the layout in [`library/template.html`](library/template.html), and the text every Copy gives, here and on the website, its Markdown twins and MCP server, in [`library/copy.mjs`](library/copy.mjs). What a copied prompt may change comes only from the `composer` in `library.json`. After editing any of them, rebuild the generated files:

```sh
node library/build.mjs
```

`--overlay <file>` merges extra fields into a private copy, and `--out <dir>` writes to another folder. Keep private builds out of this repository.

## Website

[`site/`](site/README.md) is the public Next.js library deployed on Vercel at [atlasscope.dev](https://www.atlasscope.dev). It builds static pages for every prompt, skill and symptom directly from `library/` and `plugin/`, adds `.md` twins and `llms.txt` for agents, hosts an eight-step beginner guide at `/start`, provides optional accounts (Clerk + Neon) for Starred items and collections, and serves the read-only `/mcp` endpoint. See [`site/README.md`](site/README.md) to run and test it.

## Layout

- `plugin/`: the installable plugin: manifests for Claude Code, Codex and Cursor, and one self-contained folder per skill under `plugin/skills/`, each with its own references, scripts and tests.
- `atlasscope/`: the AtlasScope setup command, hooks and Claude Code plugin (also the `atlasscope` npm package), with its tests.
- `.claude-plugin/marketplace.json`, `.agents/plugins/marketplace.json` and `.cursor-plugin/marketplace.json`: the catalogs that list the plugin. AtlasScope is listed only in the Claude Code catalog.
- `library/`: prompt library source (`library.json`, `template.html`, `copy.mjs`), editorial standard, shared build and check scripts, and public generated `dist/` exports.
- `site/`: the Next.js website and MCP server.
- `scripts/`: repo-wide checks, the generators for Engineer's and Database's references, and the optional local installer.
- `tests/`: router test cases (`tests/routing/`), library checks, and the Experience toolkit's tests and fixture apps (`tests/experience/`).
- [`PRODUCT.md`](PRODUCT.md), [`DESIGN.md`](DESIGN.md), [`AGENTS.md`](AGENTS.md) and [`CONTRIBUTING.md`](CONTRIBUTING.md): current product and engineering context.

## Contributing and security

See [CONTRIBUTING.md](CONTRIBUTING.md) to add or improve a prompt or skill, [GLOSSARY.md](GLOSSARY.md) for the terms we use, and [SECURITY.md](SECURITY.md) to report a security issue privately.

## License

[MIT](LICENSE) covers everything written for AtlasSkills: the skills, the prompt library, and the website. AtlasSkills ships no skills by other authors. The people whose skills it used to carry are named in [CREDITS.md](CREDITS.md).
