// The settings merges: idempotent, keep everything that isn't ours, and remove only ours.
import assert from "node:assert/strict";
import { mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { mergeCodexToml, mergeHooks, mergeMcpServers, geminiMcp, parseArgs, pluginEnabled, repoHookCommand, tomlHeader, verifyUrl, writeBackup } from "../lib/connect.mjs";

const theirs = { type: "command", command: "say done" };
const existing = { model: "opus", hooks: { Stop: [{ hooks: [theirs] }], PreToolUse: [{ matcher: "Bash", hooks: [theirs] }] } };

test("hooks merge is idempotent and keeps other hooks and settings", () => {
  const once = mergeHooks(existing, "claude-code");
  assert.deepEqual(mergeHooks(once, "claude-code"), once);
  assert.equal(once.model, "opus");
  assert.deepEqual(once.hooks.PreToolUse, existing.hooks.PreToolUse);
  assert.equal(once.hooks.Stop.length, 2);
  assert.deepEqual(Object.keys(once.hooks).sort(), ["PreToolUse", "SessionEnd", "SessionStart", "Stop"]);
  assert.match(once.hooks.SessionEnd[0].hooks[0].command, /\.atlasscope\/hook\.mjs" claude-code end$/);
});

test("a hook that shares a group with ours survives removal", () => {
  const shared = { hooks: { Stop: [{ hooks: [theirs, { type: "command", command: 'node "/h/.atlasscope/hook.mjs" codex heartbeat' }] }] } };
  assert.deepEqual(mergeHooks(shared, "codex", { remove: true }), { hooks: { Stop: [{ hooks: [theirs] }] } });
});

test("Gemini uses AfterAgent for turns and names its hooks", () => {
  const merged = mergeHooks({}, "gemini-cli");
  assert.deepEqual(Object.keys(merged.hooks), ["SessionStart", "AfterAgent", "SessionEnd"]);
  assert.equal(merged.hooks.AfterAgent[0].hooks[0].name, "atlasscope-heartbeat");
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
  assert.equal(twice.mcpServers.atlasscope.headers.Authorization, "Bearer lk_2");
  assert.equal(twice.mcpServers.atlasscope.httpUrl, "https://l.test/mcp");
  assert.deepEqual(mergeMcpServers(twice, null, { remove: true }), start);
  assert.deepEqual(mergeMcpServers(mergeMcpServers({}, {}), null, { remove: true }), {});
});

test("Codex config.toml keeps other tables and replaces ours", () => {
  const start = 'model = "gpt-5"\n\n[mcp_servers.other]\nurl = "https://o.test"\n\n[mcp_servers.atlasscopeish]\nurl = "x"\n';
  const once = mergeCodexToml(start, { url: "https://l.test", key: "lk_1" });
  const again = mergeCodexToml(once, { url: "https://l.test", key: "lk_2" });
  assert.equal(again.match(/\[mcp_servers\.atlasscope\]/g).length, 1);
  assert.match(again, /url = "https:\/\/l\.test\/mcp"\nhttp_headers = \{ Authorization = "Bearer lk_2" \}/);
  assert.doesNotMatch(again, /lk_1/);
  assert.equal(mergeCodexToml(again, { remove: true }), start);
  assert.equal(mergeCodexToml(mergeCodexToml("", { url: "u", key: "k" }), { remove: true }), "");
});

test("Codex tables are matched by their decoded key, however they are spelled", () => {
  assert.deepEqual(tomlHeader(`[ mcp_servers . "atlasscope" ] # ours`), ["mcp_servers", "atlasscope"]);
  assert.deepEqual(tomlHeader(`[mcp_servers.'atlasscope'.env]`), ["mcp_servers", "atlasscope", "env"]);
  assert.deepEqual(tomlHeader(`[[a."b\\u0063"]]`), ["a", "bc"]);
  for (const line of ["url = \"x\"", "[1, 2],", "[mcp_servers.atlasscope", '[a."b]']) assert.equal(tomlHeader(line), null, line);
  for (const spelled of ['[mcp_servers."atlasscope"]', "[ mcp_servers.'atlasscope' ]", '[mcp_servers . atlasscope]']) {
    const start = `model = "gpt-5"\n\n${spelled}\nurl = "old"\n\n[mcp_servers."atlasscope".env]\nA = "1"\n\n[mcp_servers."atlasscopeish"]\nurl = "x"\n`;
    const merged = mergeCodexToml(start, { url: "https://l.test", key: "lk_1" });
    assert.doesNotMatch(merged, /url = "old"|A = "1"/, spelled);
    assert.match(merged, /\[mcp_servers\."atlasscopeish"\]/);
    assert.equal(merged.match(/^\[mcp_servers\.atlasscope\]$/gm).length, 1);
  }
});

test("only a plain http(s) sign-in link on the server's own origin is shown or opened", () => {
  const server = "https://l.test";
  assert.equal(verifyUrl("https://l.test/verify?code=AB-12&x=1", server), "https://l.test/verify?code=AB-12&x=1");
  for (const bad of ["https://evil.test/verify", "http://l.test/verify", "https://l.test:8443/verify", "https://u:p@l.test/verify", "javascript:alert(1)", "file:///etc/passwd", "not a url", null]) {
    assert.equal(verifyUrl(bad, server), null, String(bad));
  }
});

test("backups never overwrite an earlier one, and are owner-only", () => {
  const dir = mkdtempSync(join(tmpdir(), "atlasscope-backup-"));
  try {
    const path = join(dir, "settings.json");
    const first = writeBackup(path, "original", "20260101T000000");
    const second = writeBackup(path, "later", "20260101T000000");
    assert.notEqual(first, second);
    assert.equal(readFileSync(first, "utf8"), "original");
    assert.equal(readFileSync(second, "utf8"), "later");
    assert.equal(readdirSync(dir).length, 2);
    if (process.platform !== "win32") for (const file of [first, second]) assert.equal(statSync(file).mode & 0o777, 0o600);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("the plugin is recognised by its id in enabledPlugins", () => {
  assert.equal(pluginEnabled({ enabledPlugins: { "atlasscope@atlasscope": true } }), true);
  assert.equal(pluginEnabled({ enabledPlugins: { "atlasscope@atlasscope": false, "atlasskills@atlasscope": true } }), false);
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
