// The hook: never holds up an agent, never sends credentials, and reports what the payload holds.
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { buildReport, eventFor, normalizeRepo, settings, stripCredentials } from "../lib/hook.mjs";
import { cleanEnv, fakeService, until } from "./server.mjs";

const HOOK = fileURLToPath(new URL("../lib/hook.mjs", import.meta.url));

test("repository addresses lose credentials", () => {
  assert.equal(stripCredentials("https://x-access-token:secret@github.com/a/b.git"), "https://github.com/a/b.git");
  assert.equal(stripCredentials("ssh://git@github.com/a/b.git"), "ssh://github.com/a/b.git");
  assert.equal(stripCredentials("git@github.com:a/b.git"), "github.com:a/b.git");
  assert.equal(stripCredentials(""), null);
});

test("repositories normalise to host/owner/name with no credentials", () => {
  for (const remote of ["https://ghp_token@github.com/Acme/App.git", "https://user:pass@github.com/acme/app", "git@github.com:acme/app.git", "ssh://git@github.com:22/acme/app.git", "https://github.com/acme/app/"]) {
    assert.equal(normalizeRepo(remote), "github.com/acme/app", remote);
  }
  assert.equal(normalizeRepo("https://gitlab.com/group/sub/proj.git"), "gitlab.com/group/sub/proj");
  for (const bad of ["", "file:///srv/repo.git", "/srv/repo.git", "https://github.com/onlyowner", "https://github.com/a/../b"]) assert.equal(normalizeRepo(bad), null, bad);
});

test("events come from the argument or the tool's own event name", () => {
  assert.equal(eventFor("claude-code", "heartbeat"), "heartbeat");
  assert.equal(eventFor("claude-code", undefined, { hook_event_name: "SessionEnd" }), "end");
  assert.equal(eventFor("gemini-cli", undefined, { hook_event_name: "AfterAgent" }), "heartbeat");
  assert.equal(eventFor("codex", "bogus", { hook_event_name: "PreToolUse" }), null);
});

test("reports carry only what the payload has", () => {
  const body = buildReport("codex", "heartbeat", { session_id: "s1", last_assistant_message: " done " }, { env: {}, account: "work", gitInfo: false });
  assert.deepEqual(Object.keys(body).sort(), ["account", "event", "machine", "session_key", "summary", "surface", "tool"]);
  assert.equal(body.summary, "done");
  assert.equal(body.surface, "local");
  assert.equal(buildReport("codex", "start", { session_id: "s1", last_assistant_message: "x" }, { env: {}, gitInfo: false }).summary, undefined);
  assert.equal(buildReport("codex", "start", {}, { env: {}, gitInfo: false }), null);
  assert.equal(buildReport("claude-code", "end", { session_id: "s" }, { env: { CLAUDE_CODE_REMOTE: "true", ATLASSCOPE_ACCOUNT: "cloud" }, gitInfo: false }).account, "cloud");
});

test("the environment wins over the config file, and keys are per tool and account", () => {
  const config = { url: "https://saved.test/", tools: { codex: { account: "work" } }, keys: { "codex/work": "lk_w", "codex/personal": "lk_p" } };
  assert.deepEqual(settings("codex", { env: {}, config }), { url: "https://saved.test", key: "lk_w", account: "work" });
  assert.deepEqual(settings("codex", { env: { ATLASSCOPE_ACCOUNT: "personal" }, config }), { url: "https://saved.test", key: "lk_p", account: "personal" });
  assert.equal(settings("codex", { env: { ATLASSCOPE_KEY: "lk_env", ATLASSCOPE_URL: "https://env.test" }, config }).url, "https://env.test");
  assert.equal(settings("gemini-cli", { env: {}, config }).key, undefined);
});

test("a saved key goes only to the server that issued it, and cloud sessions default to the cloud account", () => {
  const config = { url: "https://new.test", tools: { codex: { account: "work" } }, keys: { "codex/work": { key: "lk_w", url: "https://old.test" }, "claude-code/cloud": { key: "lk_c", url: "https://new.test" } } };
  assert.deepEqual(settings("codex", { env: {}, config }), { url: "https://old.test", key: "lk_w", account: "work" });
  assert.equal(settings("codex", { env: { ATLASSCOPE_URL: "https://other.test" }, config }).key, undefined);
  assert.deepEqual(settings("claude-code", { env: { CLAUDE_CODE_REMOTE: "true" }, config }), { url: "https://new.test", key: "lk_c", account: "cloud" });
  assert.equal(settings("claude-code", { env: {}, config }).account, "personal");
});

test("the hook exits at once with no output, and a detached copy sends a clean report", async () => {
  const service = await fakeService();
  const home = mkdtempSync(join(tmpdir(), "atlasscope-hook-"));
  try {
    const repo = join(home, "repo");
    mkdirSync(repo);
    execFileSync("git", ["init", "-q", "-b", "feature", repo]);
    execFileSync("git", ["-C", repo, "remote", "add", "origin", "https://x-access-token:SECRET@github.com/Acme/App.git"]);
    const env = cleanEnv({ HOME: home, USERPROFILE: home, ATLASSCOPE_KEY: "lk_test", ATLASSCOPE_URL: service.url, ATLASSCOPE_ACCOUNT: "personal" });
    const payload = JSON.stringify({ session_id: "sess-1", cwd: repo, hook_event_name: "Stop", last_assistant_message: "Fixed it." });
    const started = Date.now();
    const run = spawnSync(process.execPath, [HOOK, "claude-code", "heartbeat"], { input: payload, env, encoding: "utf8" });
    const elapsed = Date.now() - started;
    assert.equal(run.status, 0);
    assert.equal(run.stdout, "");
    assert.equal(run.stderr, "");
    assert.ok(elapsed < 1500, `hook took ${elapsed} ms`);
    assert.ok(await until(() => service.state.sessions.length === 1), "the detached sender never reported");
    const { auth, body } = service.state.sessions[0];
    assert.equal(auth, "Bearer lk_test");
    assert.deepEqual({ ...body, machine: undefined }, { session_key: "sess-1", event: "heartbeat", tool: "claude-code", account: "personal", machine: undefined, surface: "local", cwd: repo, repo: "github.com/acme/app", branch: "feature", summary: "Fixed it." });
    assert.doesNotMatch(JSON.stringify(body), /SECRET/);

    // A cloud-only hook does nothing locally; a broken payload or unknown tool still exits 0 silently.
    for (const [args, input] of [[["claude-code", "start", "--cloud-only"], payload], [["claude-code", "start"], "{not json"], [["nope", "start"], payload]]) {
      const quiet = spawnSync(process.execPath, [HOOK, ...args], { input, env, encoding: "utf8" });
      assert.deepEqual([quiet.status, quiet.stdout, quiet.stderr], [0, "", ""], args.join(" "));
    }
    await new Promise((done) => setTimeout(done, 300));
    assert.equal(service.state.sessions.length, 1);

    // With no key anywhere, the sender logs and sends nothing.
    const { ATLASSCOPE_KEY, ...noKey } = env;
    spawnSync(process.execPath, [HOOK, "codex", "start"], { input: payload, env: noKey, encoding: "utf8" });
    await new Promise((done) => setTimeout(done, 300));
    assert.equal(service.state.sessions.length, 1);

    // The plugin's copy steps aside when connect's hooks are installed, so a session is never reported twice.
    mkdirSync(join(home, ".claude"));
    writeFileSync(join(home, ".claude", "settings.json"), JSON.stringify({ hooks: { Stop: [{ hooks: [{ type: "command", command: `node "${home}/.atlasscope/hook.mjs" claude-code heartbeat` }] }] } }));
    spawnSync(process.execPath, [HOOK, "claude-code", "heartbeat", "--plugin"], { input: payload, env, encoding: "utf8" });
    spawnSync(process.execPath, [HOOK, "claude-code", "heartbeat"], { input: payload, env, encoding: "utf8" });
    assert.ok(await until(() => service.state.sessions.length === 2));
    await new Promise((done) => setTimeout(done, 300));
    assert.equal(service.state.sessions.length, 2);
  } finally {
    await service.close();
    rmSync(home, { recursive: true, force: true });
  }
});
