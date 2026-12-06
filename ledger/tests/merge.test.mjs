// The settings merges: idempotent, keep everything that isn't ours, and remove only ours.
import assert from "node:assert/strict";
import { test } from "node:test";
import { mergeCodexToml, mergeHooks, mergeMcpServers, geminiMcp, parseArgs, pluginEnabled, repoHookCommand } from "../lib/connect.mjs";

const theirs = { type: "command", command: "say done" };
const existing = { model: "opus", hooks: { Stop: [{ hooks: [theirs] }], PreToolUse: [{ matcher: "Bash", hooks: [theirs] }] } };

test("hooks merge is idempotent and keeps other hooks and settings", () => {
  const once = mergeHooks(existing, "claude-code");
  assert.deepEqual(mergeHooks(once, "claude-code"), once);
  assert.equal(once.model, "opus");
  assert.deepEqual(once.hooks.PreToolUse, existing.hooks.PreToolUse);
  assert.equal(once.hooks.Stop.length, 2);
  assert.deepEqual(Object.keys(once.hooks).sort(), ["PreToolUse", "SessionEnd", "SessionStart", "Stop"]);
  assert.match(once.hooks.SessionEnd[0].hooks[0].command, /\.ledger\/hook\.mjs" claude-code end$/);
});

test("a hook that shares a group with ours survives removal", () => {
  const shared = { hooks: { Stop: [{ hooks: [theirs, { type: "command", command: 'node "/h/.ledger/hook.mjs" codex heartbeat' }] }] } };
  assert.deepEqual(mergeHooks(shared, "codex", { remove: true }), { hooks: { Stop: [{ hooks: [theirs] }] } });
});

test("Gemini uses AfterAgent for turns and names its hooks", () => {
  const merged = mergeHooks({}, "gemini-cli");
  assert.deepEqual(Object.keys(merged.hooks), ["SessionStart", "AfterAgent", "SessionEnd"]);
  assert.equal(merged.hooks.AfterAgent[0].hooks[0].name, "ledger-heartbeat");
});

test("uninstall gives back exactly what was there", () => {
  assert.deepEqual(mergeHooks(mergeHooks(existing, "codex"), "codex", { remove: true }), existing);
  assert.deepEqual(mergeHooks(mergeHooks({}, "codex"), "codex", { remove: true }), {});
  const repo = mergeHooks(existing, "claude-code", { command: repoHookCommand });
  assert.match(repo.hooks.SessionStart[0].hooks[0].command, /--cloud-only$/);
  assert.deepEqual(mergeHooks(repo, "claude-code", { remove: true }), existing);
});

test("MCP server entries replace ours and keep others", () => {
  const start = { theme: "dark", mcpServers: { other: { httpUrl: "x" } } };
  const once = mergeMcpServers(start, geminiMcp("https://l.test", "lk_1"));
  const twice = mergeMcpServers(once, geminiMcp("https://l.test", "lk_2"));
  assert.equal(twice.mcpServers.ledger.headers.Authorization, "Bearer lk_2");
  assert.equal(twice.mcpServers.ledger.httpUrl, "https://l.test/mcp");
  assert.deepEqual(mergeMcpServers(twice, null, { remove: true }), start);
  assert.deepEqual(mergeMcpServers(mergeMcpServers({}, {}), null, { remove: true }), {});
});

test("Codex config.toml keeps other tables and replaces ours", () => {
  const start = 'model = "gpt-5"\n\n[mcp_servers.other]\nurl = "https://o.test"\n\n[mcp_servers.ledgerish]\nurl = "x"\n';
  const once = mergeCodexToml(start, { url: "https://l.test", key: "lk_1" });
  const again = mergeCodexToml(once, { url: "https://l.test", key: "lk_2" });
  assert.equal(again.match(/\[mcp_servers\.ledger\]/g).length, 1);
  assert.match(again, /url = "https:\/\/l\.test\/mcp"\nhttp_headers = \{ Authorization = "Bearer lk_2" \}/);
  assert.doesNotMatch(again, /lk_1/);
  assert.equal(mergeCodexToml(again, { remove: true }), start);
  assert.equal(mergeCodexToml(mergeCodexToml("", { url: "u", key: "k" }), { remove: true }), "");
});

test("the plugin is recognised by its id in enabledPlugins", () => {
  assert.equal(pluginEnabled({ enabledPlugins: { "ledger@agent-kit": true } }), true);
  assert.equal(pluginEnabled({ enabledPlugins: { "ledger@agent-kit": false, "agent-kit@agent-kit": true } }), false);
  assert.equal(pluginEnabled({}), false);
});

test("options", () => {
  const opts = parseArgs(["--tools", "codex,gemini-cli", "--key-codex=lk_x", "--dry-run", "--scan", "a", "--scan=b", "-y"]);
  assert.deepEqual(opts.tools, ["codex", "gemini-cli"]);
  assert.deepEqual(opts.keys, { codex: "lk_x" });
  assert.deepEqual(opts.scan, ["a", "b"]);
  assert.equal(opts.dry && opts.yes, true);
  assert.throws(() => parseArgs(["--tools", "cursor"]), /Unknown tool cursor/);
  assert.throws(() => parseArgs(["--bogus"]), /Unknown option/);
  assert.throws(() => parseArgs(["--url"]), /needs a value/);
  assert.throws(() => parseArgs(["--url", "ftp://x"]), /must start with https/);
});
