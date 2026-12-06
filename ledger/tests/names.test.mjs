// A rename starts in lib/constants.mjs. JSON can't import it, so this checks the JSON files agree with it.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { CONFIG_DIR, DEFAULT_URL, MARKETPLACE, NAME, PACKAGE } from "../lib/constants.mjs";

const read = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));

test("package, plugin, MCP server, skill and catalog use the names in constants.mjs", () => {
  const pkg = read("../package.json");
  const plugin = read("../.claude-plugin/plugin.json");
  assert.equal(pkg.name, PACKAGE);
  assert.deepEqual(Object.keys(pkg.bin), [NAME]);
  assert.equal(pkg.version, plugin.version);
  assert.equal(plugin.name, NAME);
  assert.deepEqual(plugin.network.hosts, [new URL(DEFAULT_URL).host]);
  assert.deepEqual(read("../.mcp.json").mcpServers, { [NAME]: { type: "http", url: `${DEFAULT_URL}/mcp` } });
  assert.match(readFileSync(new URL(`../skills/${NAME}/SKILL.md`, import.meta.url), "utf8"), new RegExp(`^---\\nname: ${NAME}\\n`));
  const catalog = read("../../.claude-plugin/marketplace.json");
  assert.equal(catalog.name, MARKETPLACE);
  const entry = catalog.plugins.find((p) => p.name === NAME);
  assert.ok(entry, `${NAME} is in the Claude Code catalog`);
  assert.equal(entry.version, plugin.version);
  assert.equal(entry.description, plugin.description);
  assert.ok(!CONFIG_DIR.includes("/"));
});

test("the plugin's hooks run the shipped hook for every event connect installs", async () => {
  const { TOOL_EVENTS } = await import("../lib/hook.mjs");
  const { hooks } = read("../hooks/hooks.json");
  assert.deepEqual(Object.keys(hooks), Object.keys(TOOL_EVENTS["claude-code"]));
  for (const [name, event] of Object.entries(TOOL_EVENTS["claude-code"])) {
    assert.equal(hooks[name][0].hooks[0].command, `node "\${CLAUDE_PLUGIN_ROOT}/lib/hook.mjs" claude-code ${event} --plugin 2>/dev/null || true`);
  }
});
