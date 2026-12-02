# Design Kit

Original design skills for AI coding agents. Type `/keen` and what you want in plain words. It picks the job that fits, says why in a line, does it, and reports in plain English with proof to look at.

It ships four skills, all written for Agent Kit:

- `/keen` gives a product an original look, or finds what is wrong with a screen and fixes it. Type it alone for a short menu, or with one of its 22 jobs: `create`, `init`, `document`, `shape`, `critique`, `audit`, `variants`, `distill`, `layout`, `words`, `onboard`, `convert`, `type`, `colour`, `bolder`, `quieter`, `polish`, `harden`, `adapt`, `native`, `optimize` and `extract`. It measures in a real browser and shows before and after.
- `/studio` opens a live page for choosing how an interface looks, across sixteen subjects from buttons, colours and type to fields, navigation and imagery. Every option is drawn with the project's own words. You compare, undo, then send a proposal to the chat. Nothing in the application changes until you say so.
- `/fix-writing` rewrites text that reads stiff, wordy or machine-written. Words inside an interface go to `/keen words`. For other text it uses the Humanizer, Sepia and slop-guard plugins when they are installed; install them from their authors (see [CREDITS.md](../../../../CREDITS.md)).
- `/design-setup` explains and saves the two choices Claude Code asks about at install: whether `/keen` starts on its own, and whether it asks before it edits.

`/keen`, `/studio` and `/design-setup` run only when you type them, unless you choose automatic start for `/keen` at install. The agent can reach for `/fix-writing` when you ask it to fix text.

Before version 2.0.0 the kit carried a router and 35 skills by other authors. [What replaced what](../../README.md#what-replaced-what) lists each old command and what to type now, and what is not replaced yet.

## Install

**Claude Code on a computer (Mac, Windows, Linux)**

```sh
claude plugin marketplace add AtlasScope/agent-kit
claude plugin install design-kit@agent-kit
```

Update later with `claude plugin marketplace update agent-kit` and `claude plugin update design-kit@agent-kit`.

**Codex on a computer**

```sh
codex plugin marketplace add AtlasScope/agent-kit
codex plugin add design-kit@agent-kit
```

Update with `codex plugin marketplace upgrade design-kit`.

**Cloud Claude Code sessions (claude.ai/code)**

Cloud sessions only get what the repo declares. Add this to the repo's `.claude/settings.json`, merged with anything already there:

```json
{
  "extraKnownMarketplaces": {
    "agent-kit": { "source": { "source": "github", "repo": "AtlasScope/agent-kit" } }
  },
  "enabledPlugins": {
    "design-kit@agent-kit": true
  }
}
```

**claude.ai chats and Projects**

Not supported from version 2.0.0. `/keen` and `/studio` run scripts and open a browser against your project, which a claude.ai chat cannot do, so the single-zip bundle was removed.

**Another Claude account**

Plugins install per computer, not per account, so a second account on a computer that already has the kit sees it in Claude Code. Cloud sessions follow the repo, whichever account opens them.

**Hermes Agent**

```sh
hermes skills install AtlasScope/agent-kit/kits/design-kit/plugins/design-kit/skills/<name> --category design
```

## Updating the library

The design commands and recipes on the website come from `library/library.json`. After changing a design entry there, rebuild from the repo root with `node library/build.mjs --all`, then run `node library/check.mjs`.
