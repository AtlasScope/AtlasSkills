// connect end to end, in a throwaway home folder against a stand-in service: sign-in, idempotent install with
// backups, projects, the test report, plugin hand-over, uninstall, and cloud setup for one repository.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";
import { cleanEnv, fakeService } from "./server.mjs";

const BIN = fileURLToPath(new URL("../cli.mjs", import.meta.url));
let service;
let home;
let env;
const json = (value) => `${JSON.stringify(value, null, 2)}\n`;
const read = (...parts) => readFileSync(join(home, ...parts), "utf8");
// Asynchronous, so the stand-in service in this process can answer while connect runs.
const run = async (...args) => {
  const child = spawn(process.execPath, [BIN, ...args], { env, stdio: ["ignore", "pipe", "pipe"] });
  let stdout = "";
  let stderr = "";
  child.stdout.on("data", (chunk) => (stdout += chunk));
  child.stderr.on("data", (chunk) => (stderr += chunk));
  const status = await new Promise((done) => child.on("close", done));
  assert.equal(status, 0, `${args.join(" ")}\n${stdout}\n${stderr}`);
  return stdout;
};
const backups = (dir) => readdirSync(join(home, dir)).filter((name) => name.includes(".bak-atlasscope-"));

const claudeBefore = json({ model: "opus", hooks: { Stop: [{ hooks: [{ type: "command", command: "say done" }] }] } });
const geminiBefore = json({ theme: "dark", mcpServers: { other: { httpUrl: "https://o.test" } } });
const tomlBefore = 'model = "gpt-5"\n\n[mcp_servers.other]\nurl = "https://o.test"\n';

before(async () => {
  service = await fakeService();
  home = mkdtempSync(join(tmpdir(), "atlasscope-connect-"));
  for (const dir of [".claude", ".codex", ".gemini", "bin", "code/app/.git", "code/old/.git"]) mkdirSync(join(home, dir), { recursive: true });
  writeFileSync(join(home, ".claude/settings.json"), claudeBefore);
  writeFileSync(join(home, ".gemini/settings.json"), geminiBefore);
  writeFileSync(join(home, ".codex/config.toml"), tomlBefore);
  writeFileSync(join(home, "code/app/.git/config"), '[remote "origin"]\n\turl = https://tok@github.com/me/App.git\n');
  writeFileSync(join(home, "code/old/.git/config"), '[remote "origin"]\n\turl = git@github.com:acme/old.git\n');
  // A stand-in claude command that records how it was called.
  writeFileSync(join(home, "bin/claude"), `#!/bin/sh\necho "$@" >> "${join(home, "claude.log")}"\n`);
  chmodSync(join(home, "bin/claude"), 0o755);
  env = cleanEnv({ HOME: home, USERPROFILE: home, PATH: `${join(home, "bin")}:/usr/bin:/bin` });
});

after(async () => {
  await service?.close();
  if (home) rmSync(home, { recursive: true, force: true });
});

test("first run signs in, installs everything with backups, adds projects and tests each agent", async () => {
  const out = await run("connect", "--yes", "--no-browser", "--url", service.url, "--key-codex", "lk_given");
  assert.deepEqual(service.state.starts.map((start) => [start.tool, start.account]), [["claude-code", "personal"], ["gemini-cli", "personal"]]);

  const config = JSON.parse(read(".atlasscope/config.json"));
  assert.equal(statSync(join(home, ".atlasscope/config.json")).mode & 0o777, 0o600);
  const issued = (key) => ({ key, url: service.url });
  assert.deepEqual(config.keys, { "claude-code/personal": issued("lk_dc-claude-code"), "codex/personal": issued("lk_given"), "gemini-cli/personal": issued("lk_dc-gemini-cli") });
  assert.ok(existsSync(join(home, ".atlasscope/hook.mjs")) && existsSync(join(home, ".atlasscope/constants.mjs")));

  const claude = JSON.parse(read(".claude/settings.json"));
  assert.equal(claude.model, "opus");
  assert.equal(claude.hooks.Stop.length, 2);
  assert.match(claude.hooks.SessionStart[0].hooks[0].command, /\.atlasscope\/hook\.mjs" claude-code start$/);
  assert.equal(JSON.parse(read(".codex/hooks.json")).hooks.SessionEnd.length, 1);
  assert.match(read(".codex/config.toml"), /\[mcp_servers\.atlasscope\]\nurl = ".*\/mcp"\nhttp_headers = \{ Authorization = "Bearer lk_given" \}/);
  assert.equal(JSON.parse(read(".gemini/settings.json")).mcpServers.atlasscope.headers.Authorization, "Bearer lk_dc-gemini-cli");
  assert.match(read("claude.log"), /mcp add --transport http --scope user atlasscope http:\/\/127\.0\.0\.1:\d+\/mcp --header Authorization: Bearer lk_dc-claude-code/);
  // Existing files were backed up once; files that didn't exist weren't.
  assert.equal(backups(".claude").length, 1);
  assert.equal(readFileSync(join(home, ".claude", backups(".claude")[0]), "utf8"), claudeBefore);
  assert.equal(backups(".gemini").length, 1);
  // Files that now hold a key, and their backups, are owner-only.
  for (const file of [".codex/config.toml", ".gemini/settings.json", `.gemini/${backups(".gemini")[0]}`, `.codex/${backups(".codex").find((name) => name.startsWith("config.toml"))}`]) {
    assert.equal(statSync(join(home, file)).mode & 0o777, 0o600, file);
  }

  assert.deepEqual(service.state.projects.slice(1).map(({ name, repos }) => [name, repos]), [["app", ["github.com/me/app"]]], "acme/old is already a project; the token in the remote never leaves");
  assert.equal(service.state.sessions.length, 6);
  assert.deepEqual(new Set(service.state.sessions.map(({ auth }) => auth)), new Set(["Bearer lk_dc-claude-code", "Bearer lk_given", "Bearer lk_dc-gemini-cli"]));
  assert.match(out, /Test report/);
  assert.equal(out.match(/test session: reached AtlasScope/g).length, 3);
  assert.doesNotMatch(out, /FAILED/);
});

test("running it again changes nothing and signs in for nothing", async () => {
  const snapshot = [".claude/settings.json", ".codex/hooks.json", ".codex/config.toml", ".gemini/settings.json", ".atlasscope/config.json"].map((file) => read(file));
  const out = await run("connect", "--yes", "--no-browser", "--url", service.url);
  assert.equal(service.state.starts.length, 2);
  assert.deepEqual([".claude/settings.json", ".codex/hooks.json", ".codex/config.toml", ".gemini/settings.json", ".atlasscope/config.json"].map((file) => read(file)), snapshot);
  assert.equal(backups(".claude").length, 1);
  assert.match(out, /already belong to projects/);
  assert.equal(service.state.projects.length, 2);
});

test("a dry run writes and sends nothing", async () => {
  const sessions = service.state.sessions.length;
  const out = await run("connect", "--uninstall", "--dry-run");
  assert.match(out, /would update .*settings\.json/);
  assert.match(read(".claude/settings.json"), /\.atlasscope\/hook\.mjs/);
  assert.equal(service.state.sessions.length, sessions);
});

test("with the Claude Code plugin enabled, connect leaves hooks and MCP to the plugin", async () => {
  const settings = JSON.parse(read(".claude/settings.json"));
  writeFileSync(join(home, ".claude/settings.json"), json({ ...settings, enabledPlugins: { "atlasscope@atlasscope": true } }));
  const out = await run("connect", "--yes", "--no-browser", "--no-projects", "--tools", "claude-code", "--url", service.url);
  const after = JSON.parse(read(".claude/settings.json"));
  assert.deepEqual(after.hooks, { Stop: [{ hooks: [{ type: "command", command: "say done" }] }] });
  assert.match(read("claude.log").trim().split("\n").at(-1), /^mcp remove --scope user atlasscope$/);
  assert.match(out, /hooks: from the atlasscope plugin/);
  writeFileSync(join(home, ".claude/settings.json"), json({ ...after, enabledPlugins: undefined }));
  await run("connect", "--yes", "--no-browser", "--no-projects", "--tools", "claude-code", "--url", service.url);
});

test("uninstall gives back the original settings and keeps the keys", async () => {
  await run("connect", "--uninstall");
  assert.equal(read(".claude/settings.json"), claudeBefore);
  assert.equal(read(".gemini/settings.json"), geminiBefore);
  assert.equal(read(".codex/config.toml"), tomlBefore);
  assert.deepEqual(JSON.parse(read(".codex/hooks.json")), {});
  assert.ok(!existsSync(join(home, ".atlasscope/hook.mjs")));
  assert.ok(existsSync(join(home, ".atlasscope/config.json")));
  assert.match(read("claude.log").trim().split("\n").at(-1), /^mcp remove --scope user atlasscope$/);
});

test("--repo sets up cloud sessions in one repository, idempotently, and --uninstall takes it out", async () => {
  const repo = join(home, "code/app");
  writeFileSync(join(repo, ".mcp.json"), json({ mcpServers: { db: { command: "db" } } }));
  const out = await run("connect", "--repo", repo, "--no-browser", "--url", service.url);
  assert.equal(service.state.starts.at(-1).machine, "cloud");
  assert.match(out, /ATLASSCOPE_KEY=lk_dc-claude-code and ATLASSCOPE_ACCOUNT=cloud/);
  const settings = JSON.parse(readFileSync(join(repo, ".claude/settings.json"), "utf8"));
  assert.equal(settings.hooks.SessionStart[0].hooks[0].command, 'node "$CLAUDE_PROJECT_DIR/.atlasscope/hook.mjs" claude-code start --cloud-only');
  const mcp = JSON.parse(readFileSync(join(repo, ".mcp.json"), "utf8"));
  assert.deepEqual(mcp.mcpServers.atlasscope, { type: "http", url: `\${ATLASSCOPE_URL:-${service.url}}/mcp`, headers: { Authorization: "Bearer ${ATLASSCOPE_KEY:-}" } });
  assert.ok(existsSync(join(repo, ".atlasscope/hook.mjs")));

  const starts = service.state.starts.length;
  const snapshot = readFileSync(join(repo, ".claude/settings.json"), "utf8") + readFileSync(join(repo, ".mcp.json"), "utf8");
  await run("connect", "--repo", repo, "--no-browser", "--url", service.url);
  assert.equal(service.state.starts.length, starts, "the saved cloud key is reused");
  assert.equal(readFileSync(join(repo, ".claude/settings.json"), "utf8") + readFileSync(join(repo, ".mcp.json"), "utf8"), snapshot);

  // --no-hooks leaves the hook out of the repository.
  const other = join(home, "code/old");
  const bare = await run("connect", "--repo", other, "--no-hooks", "--no-browser", "--url", service.url);
  assert.ok(!existsSync(join(other, ".atlasscope")) && !existsSync(join(other, ".claude")));
  assert.ok(existsSync(join(other, ".mcp.json")));
  assert.match(bare, /Commit \.mcp\.json\./);

  await run("connect", "--repo", repo, "--uninstall");
  assert.deepEqual(JSON.parse(readFileSync(join(repo, ".mcp.json"), "utf8")), { mcpServers: { db: { command: "db" } } });
  assert.deepEqual(JSON.parse(readFileSync(join(repo, ".claude/settings.json"), "utf8")), {});
  assert.ok(!existsSync(join(repo, ".atlasscope")));
});

test("a saved key never goes to another server: --url elsewhere signs in afresh", async () => {
  const elsewhere = await fakeService();
  try {
    await run("connect", "--yes", "--no-browser", "--no-projects", "--tools", "codex", "--url", elsewhere.url);
    assert.deepEqual(elsewhere.state.starts.map((start) => start.tool), ["codex"]);
    assert.deepEqual(new Set(elsewhere.state.sessions.map(({ auth }) => auth)), new Set(["Bearer lk_dc-codex"]));
    const config = JSON.parse(read(".atlasscope/config.json"));
    assert.deepEqual(config.keys["codex/personal"], { key: "lk_dc-codex", url: elsewhere.url });
    assert.deepEqual(config.keys["gemini-cli/personal"], { key: "lk_dc-gemini-cli", url: service.url }, "other keys keep their own server");
    assert.doesNotMatch(read(".codex/config.toml"), /lk_given/);
  } finally {
    await elsewhere.close();
  }
});
