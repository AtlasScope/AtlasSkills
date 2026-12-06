#!/usr/bin/env node
// Session hook. Claude Code, Codex and Gemini CLI run it on their lifecycle hooks:
//   node hook.mjs <tool> <start|heartbeat|end> [--cloud-only] [--plugin]
//
// It reads the tool's hook JSON on stdin, hands the few fields it needs to a detached copy of itself and exits 0 at
// once with nothing on stdout or stderr, so an agent never waits on the network or reads a decision from it. The
// detached copy adds the git remote and branch and POSTs /api/v1/sessions with a 3-second timeout. Problems go to a
// small log in the config folder, never to the agent.
// Key, URL and account: <ENV>_KEY / <ENV>_URL / <ENV>_ACCOUNT in the environment (cloud sessions), else the config file.

import { execFileSync, spawn } from "node:child_process";
import { appendFileSync, readFileSync, realpathSync, statSync, truncateSync } from "node:fs";
import { homedir, hostname } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { CONFIG_DIR, DEFAULT_URL, ENV } from "./constants.mjs";

const DIR = join(homedir(), CONFIG_DIR);
const LOG = join(DIR, "hook.log");

/** Our event for each tool's own hook event. connect.mjs installs exactly these. */
export const TOOL_EVENTS = {
  "claude-code": { SessionStart: "start", Stop: "heartbeat", SessionEnd: "end" },
  codex: { SessionStart: "start", Stop: "heartbeat", SessionEnd: "end" },
  "gemini-cli": { SessionStart: "start", AfterAgent: "heartbeat", SessionEnd: "end" },
};

const EVENTS = new Set(["start", "heartbeat", "end"]);

/** The event named on the command line, else the one the tool's payload names. */
export function eventFor(tool, arg, payload = {}) {
  if (EVENTS.has(arg)) return arg;
  return TOOL_EVENTS[tool]?.[payload.hook_event_name] ?? null;
}

/** A git remote without user, password or token: https://x:tok@github.com/a/b -> https://github.com/a/b. */
export function stripCredentials(remote) {
  const value = String(remote ?? "").trim();
  if (!value) return null;
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(value)) {
    try {
      const url = new URL(value);
      url.username = "";
      url.password = "";
      return url.toString().replace(/\/$/, "");
    } catch {
      return null;
    }
  }
  return value.replace(/^[^@/\s]+@(?=[^:/\s]+:)/, ""); // scp form: git@github.com:a/b -> github.com:a/b
}

/**
 * The form the service matches projects on: host/owner/name, lower case, no scheme, port, credentials or .git.
 * https://tok@github.com/Acme/App.git, git@github.com:acme/app and ssh://git@github.com:22/acme/app all give
 * github.com/acme/app. Anything that isn't a host plus at least owner/name gives null.
 */
export function normalizeRepo(remote) {
  const clean = stripCredentials(remote);
  if (!clean) return null;
  let host;
  let path;
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(clean)) {
    try {
      const url = new URL(clean);
      if (url.protocol === "file:") return null;
      host = url.hostname;
      path = url.pathname;
    } catch {
      return null;
    }
  } else {
    const scp = clean.match(/^([^:/\s]+):(.+)$/);
    if (!scp) return null;
    [, host, path] = scp;
  }
  const parts = decodeURIComponent(path).replace(/\.git\/?$/i, "").split("/").filter(Boolean);
  if (!host || parts.length < 2 || parts.some((part) => part === "." || part === "..")) return null;
  return [host, ...parts].join("/").toLowerCase();
}

const clip = (value, max) => {
  const text = typeof value === "string" ? value.trim() : "";
  return text ? text.slice(0, max) : undefined;
};

function git(cwd, args) {
  try {
    return execFileSync("git", ["-C", cwd, ...args], { encoding: "utf8", timeout: 1500, stdio: ["ignore", "pipe", "ignore"] }).trim() || null;
  } catch {
    return null;
  }
}

/** The request body for POST /api/v1/sessions, from the tool's hook payload. Only the fields we actually have. */
export function buildReport(tool, event, payload, { env = process.env, account, gitInfo = true } = {}) {
  const sessionKey = clip(payload.session_id ?? env.GEMINI_SESSION_ID, 200);
  if (!sessionKey || !EVENTS.has(event)) return null;
  const cwd = clip(payload.cwd ?? env.CLAUDE_PROJECT_DIR ?? env.GEMINI_PROJECT_DIR, 1000);
  const remote = gitInfo && cwd ? git(cwd, ["remote", "get-url", "origin"]) : null;
  const branch = gitInfo && cwd ? git(cwd, ["branch", "--show-current"]) : null;
  const summary = clip(payload.last_assistant_message ?? payload.prompt_response, 2000);
  const body = {
    session_key: sessionKey,
    event,
    tool,
    account: clip(env[`${ENV}_ACCOUNT`] || account, 80),
    machine: clip(hostname(), 80),
    surface: env.CLAUDE_CODE_REMOTE === "true" ? "cloud" : "local",
    cwd,
    repo: clip(normalizeRepo(remote) ?? stripCredentials(remote), 300),
    branch: clip(branch, 200),
    summary: event === "start" ? undefined : summary,
  };
  return Object.fromEntries(Object.entries(body).filter(([, value]) => value !== undefined && value !== null));
}

function log(message) {
  try {
    if (statSync(LOG, { throwIfNoEntry: false })?.size > 64 * 1024) truncateSync(LOG, 0);
    appendFileSync(LOG, `${new Date().toISOString()} ${message}\n`, { mode: 0o600 });
  } catch {}
}

function readJsonFile(path) {
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch {
    return {};
  }
}

const origin = (url) => {
  try {
    return new URL(url).origin;
  } catch {
    return null;
  }
};

/** True when `url` is on the same origin (scheme, host and port) as `server`. */
export const sameOrigin = (url, server) => Boolean(origin(url)) && origin(url) === origin(server);

/**
 * A saved key as { key, url }: the key and the server that issued it. Keys saved before the server was recorded are
 * plain strings and count as issued by the config's own url.
 */
export function savedKey(config, slot) {
  const entry = config?.keys?.[slot];
  if (typeof entry === "string") return { key: entry, url: config.url ?? DEFAULT_URL };
  return entry && typeof entry.key === "string" && typeof entry.url === "string" ? entry : null;
}

/**
 * Where to report, with which key, for which account. The environment wins over the config file. A saved key goes
 * only to the server that issued it; in a cloud session the account defaults to "cloud", as connect --repo signs in.
 */
export function settings(tool, { env = process.env, config = readJsonFile(join(DIR, "config.json")) } = {}) {
  const account = env[`${ENV}_ACCOUNT`] || config.tools?.[tool]?.account || (env.CLAUDE_CODE_REMOTE === "true" ? "cloud" : "personal");
  const saved = savedKey(config, `${tool}/${account}`);
  const url = (env[`${ENV}_URL`] || saved?.url || config.url || DEFAULT_URL).replace(/\/+$/, "");
  const key = env[`${ENV}_KEY`] || (saved && sameOrigin(url, saved.url) ? saved.key : undefined);
  return { url, key, account };
}

/** The same session reported twice would be noise: the plugin's copy steps aside when connect's hooks are installed. */
function connectHooksPresent(env) {
  const ours = new RegExp(`${CONFIG_DIR.replace(".", "\\.")}[\\\\/]hook\\.mjs`);
  const has = (path) => {
    try {
      return ours.test(readFileSync(path, "utf8"));
    } catch {
      return false;
    }
  };
  if (has(join(homedir(), ".claude", "settings.json"))) return true;
  return env.CLAUDE_CODE_REMOTE === "true" && Boolean(env.CLAUDE_PROJECT_DIR) && has(join(env.CLAUDE_PROJECT_DIR, ".claude", "settings.json"));
}

/** POST one report. Used by the detached sender and by connect for its test report. */
export async function sendReport(url, key, body, timeoutMs = 3000) {
  const response = await fetch(`${url}/api/v1/sessions`, {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!response.ok) throw new Error(`answered ${response.status}: ${(await response.text()).slice(0, 200)}`);
  return response.json().catch(() => ({}));
}

async function readStdin() {
  if (process.stdin.isTTY) return "";
  let text = "";
  process.stdin.setEncoding("utf8");
  await new Promise((resolve) => {
    process.stdin.on("data", (chunk) => {
      if (text.length < 1_000_000) text += chunk;
    });
    process.stdin.on("end", resolve);
    process.stdin.on("error", resolve);
    setTimeout(resolve, 1000).unref();
  });
  return text;
}

/** Only the payload fields buildReport reads, so a large tool payload never rides along in the environment. */
const pick = (payload) => ({
  session_id: payload.session_id,
  cwd: payload.cwd,
  hook_event_name: payload.hook_event_name,
  last_assistant_message: clip(payload.last_assistant_message, 2000),
  prompt_response: clip(payload.prompt_response, 2000),
});

const PAYLOAD_VAR = `${ENV}_HOOK_PAYLOAD`;

async function main() {
  const [tool, arg, ...flags] = process.argv.slice(2);
  if (tool === "--send") {
    // Detached sender: the agent has already moved on.
    const { tool: name, event, payload, plugin } = JSON.parse(process.env[PAYLOAD_VAR] ?? "{}");
    if (plugin && connectHooksPresent(process.env)) return;
    const { url, key, account } = settings(name);
    if (!key) return log(`${name}: no key for this tool and account yet; run connect or set ${ENV}_KEY`);
    const body = buildReport(name, event, payload ?? {}, { account });
    if (body) await sendReport(url, key, body).catch((error) => log(`${name} ${event}: ${error.message}`));
    return;
  }
  if (!TOOL_EVENTS[tool]) return;
  if (flags.includes("--cloud-only") && process.env.CLAUDE_CODE_REMOTE !== "true") return;
  let payload = {};
  try {
    payload = JSON.parse((await readStdin()) || "{}");
  } catch {}
  const event = eventFor(tool, arg, payload);
  if (!event) return;
  const child = spawn(process.execPath, [fileURLToPath(import.meta.url), "--send"], {
    detached: true,
    stdio: "ignore",
    windowsHide: true,
    env: { ...process.env, [PAYLOAD_VAR]: JSON.stringify({ tool, event, payload: pick(payload), plugin: flags.includes("--plugin") }) },
  });
  child.unref();
}

const isMain = () => {
  try {
    return Boolean(process.argv[1]) && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
};

if (isMain()) {
  main()
    .catch((error) => log(String(error?.message ?? error)))
    .finally(() => {
      process.exitCode = 0;
    });
}
