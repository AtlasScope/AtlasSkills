# AtlasScope

AtlasScope gives every coding agent you use one shared task board. Claude Code on your laptop, Claude Code in the cloud, Codex and Gemini CLI all see the same tasks, and each session shows up on the board with its repository and branch. The agents' own lifecycle hooks keep the board current, so no tokens are spent on bookkeeping.

This folder is the free, open-source half: the setup command, the hooks and a Claude Code plugin. The board itself is a hosted service at [app.atlasscope.dev](https://app.atlasscope.dev).

> **Not open yet.** The hosted service is not running and the `atlasscope` npm package is not published, so the commands below do not work today.

## Set it up

You need [Node.js](https://nodejs.org) 20 or later. In a terminal, run:

```sh
npx atlasscope connect
```

It walks you through five things:

1. **Finds your agents.** It looks for Claude Code, Codex and Gemini CLI and asks for an account label for each (press Enter for `personal`; use `work` or similar if you use a separate account).
2. **Signs you in.** A browser tab opens for each agent. Sign in and confirm the code shown in the terminal. Each agent and account gets its own key, saved in `~/.atlasscope/config.json`, which only you can read.
3. **Connects the agents.** It adds the session hooks and the AtlasScope MCP server to each agent's settings. Before changing a file it saves a copy next to it (`settings.json.bak-atlasscope-<time>`). Running it again updates its own entries and leaves everything else alone.
4. **Turns your repositories into projects.** It looks in the usual code folders (`~/code`, `~/src`, `~/Developer`, `~/projects` and others) for git repositories, lists the ones that aren't projects yet, and lets you skip or rename any before adding them. Two copies of the same repository become one project.
5. **Tests each agent.** It sends a test session with each key and prints what worked.

Then restart any agent sessions you have open. Codex runs new hooks only after you trust them: open Codex and type `/hooks` once.

### Options

| Option | What it does |
| --- | --- |
| `--dry-run` | Shows every change it would make, and changes and sends nothing |
| `--uninstall` | Removes the hooks and MCP entries. Your keys stay in `~/.atlasscope/config.json` until you delete it; revoke them on the website |
| `--tools claude-code,codex,gemini-cli` | Sets up only these agents |
| `--account <label>` | Uses this account label without asking |
| `--key-<tool> <key>` | Uses a key you already have instead of signing in |
| `--repo <folder>` | Sets up Claude Code cloud sessions for one repository (below) |
| `--scan <folder>` | Also looks for repositories in this folder |
| `--no-hooks`, `--no-mcp`, `--no-projects` | Skips that part |
| `--no-browser` | Prints the sign-in links instead of opening them |
| `--yes` | Asks nothing and adds every repository it finds as a project |
| `--url <url>` | Uses another AtlasScope server |

## Claude Code: the plugin

If you use Claude Code, you can install AtlasScope as a plugin instead of running anything:

```sh
claude plugin marketplace add AtlasScope/atlasskills
claude plugin install atlasscope@atlasscope
```

The plugin adds the same session hooks, the AtlasScope MCP server (Claude Code asks you to sign in the first time; type `/mcp` if it doesn't) and a short skill that teaches the agent the habit: check what's next, claim a task before starting, update at milestones, finish with what was verified, and capture ideas instead of chasing them. The hooks report sessions once a key exists, so also run `npx atlasscope connect --tools claude-code` once. When the plugin is enabled, `connect` leaves the hooks and MCP server to the plugin, so nothing is reported twice.

## Cloud sessions

A Claude Code cloud session starts from a fresh copy of your repository, so the repository carries the hook:

```sh
npx atlasscope connect --repo path/to/your/repo
```

This adds `.atlasscope/hook.mjs`, project hooks in `.claude/settings.json` that run only in the cloud, and a `atlasscope` entry in `.mcp.json` that reads its key from the environment. It signs you in for a cloud key and prints it. Commit the files, then in the cloud environment's settings set `ATLASSCOPE_KEY` to that key and `ATLASSCOPE_ACCOUNT` to the account it prints (`cloud` unless you pass `--account`), and allow network access to `app.atlasscope.dev`. `--repo <folder> --uninstall` takes it out again.

## What the hooks do and don't do

The hook starts, hands the session's details to a background copy of itself and exits at once with no output, so an agent never waits for AtlasScope and a slow or unreachable server can't block it. The background copy sends the session id, the agent, your account label, the computer's name, the folder, the repository (with any password or token removed from its address), the branch, and the agent's last message when a turn or session ends. Problems are written to `~/.atlasscope/hook.log`, which stays small.

## For developers

No dependencies. `lib/constants.mjs` holds every outside name (product, command, package, config folder, default URL, environment variables); `tests/names.test.mjs` checks that the JSON files agree with it. Run the tests with:

```sh
node --test "atlasscope/tests/*.test.mjs"
```

MIT licensed.
