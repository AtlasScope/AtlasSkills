# design-kit

The **Design Kit** plugin is in [`plugins/design-kit`](plugins/design-kit/README.md), with its README. That folder is what Claude Code, Codex and the plugin directory install.

Version 2.0.0 ships four skills, all written for Agent Kit: `/keen`, `/studio`, `/fix-writing` and `/design-setup`. It no longer ships skills by other authors and no longer routes to outside plugins. The authors whose skills it used to carry are credited under "Inspired by" in [CREDITS.md](../../CREDITS.md).

## Install

```sh
claude plugin marketplace add AtlasScope/agent-kit
claude plugin install design-kit@agent-kit
```

The [repository README](https://github.com/AtlasScope/agent-kit#install) covers cloud sessions, Codex and Cursor.

## What replaced what

Each command the kit used to ship, and what to type now. `/motion` is in motion-kit.

| Before 2.0.0 | Type this now |
|---|---|
| `/design` (the router) | `/keen` |
| `/design next` (recipes, one step at a time) | Run the recipe's steps from the [library](https://www.atlasscope.dev/prompts), one per message |
| `/palette-builder` | `/studio` |
| `/web-typography` | `/keen type` |
| `/refactoring-ui` | `/keen layout` |
| `/top-design` | `/keen create` |
| `/hallmark`, `/hallmark redesign`, and choosing a genre | `/keen create` |
| `/hallmark audit` | `/keen critique` |
| `/ux-heuristics`, `/steve-jobs-design-review`, `/design-everyday-things` | `/keen critique` |
| `/prototype` | `/keen variants` |
| `/oklch-skill`, `/color-expert` | `/keen colour`, or `/studio` to choose a palette by looking |
| `/ux-writing` | `/keen words` |
| `/cro` | `/keen convert` for the page itself |
| `/ios-hig-design` | `/keen native` |
| `/mobile-native` | `/keen adapt` |
| `/break-ui` | `/keen harden` |
| `/emil-design-eng` | `/keen polish` |
| `/animate`, `/animate-expo`, `/apple-design`, `/microinteractions` | `/motion build` |
| `/review-animations`, `/find-animation-opportunities`, `/improve-animations` | `/motion review` |
| `/animation-performance` | `/motion fix` |
| `/animation-vocabulary` | `/motion` with the effect described in your own words |

## Not replaced in this release

Nothing in Agent Kit does these jobs yet. The skills are still available from their authors (see [CREDITS.md](../../CREDITS.md)).

| Was | What it did | Where it is headed |
|---|---|---|
| `/swiftui-pro`, `/write-swift` | Reviewing and writing Swift and SwiftUI code | `/engineer` |
| `/pick-ui-library`, `/ask-sonner` | Choosing an interface library, and answering questions about one | `/engineer` |
| `/improve-retention`, `/hooked-ux` | Keeping people coming back, and habit loops | A product-development area |
| `/lean-ux` | Testing an idea before building it | A product-development area |
| `/cro` beyond the page, `/product-marketing` | Conversion strategy, positioning and audience | A product-development area |
| `/copywriting`, `/stop-slop` | Marketing copy and prose rules | A writing area. `/fix-writing` still rewrites text that reads badly |
