// connect: sets up this computer's coding agents to share one task board.
//
// For each agent found (Claude Code, Codex, Gemini CLI) it signs in through the browser and gets that tool and account
// its own key, saves the keys in ~/<CONFIG_DIR>/config.json (mode 600), copies the hook next to it, merges session
// hooks into the agent's settings, adds the MCP server, offers the git repositories it finds as projects, and ends with
// a test report per agent. Every file it changes is backed up first; running it again replaces its own entries only.

import { execFileSync, spawn } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, readFileSync, rmdirSync, rmSync, readdirSync, writeFileSync } from "node:fs";
import { homedir, hostname } from "node:os";
import { delimiter, dirname, join, resolve } from "node:path";
import { createInterface } from "node:readline/promises";
import { fileURLToPath } from "node:url";
import { CONFIG_DIR, DEFAULT_URL, ENV, MARKETPLACE, MARKETPLACE_REPO, NAME, PACKAGE, PRODUCT } from "./constants.mjs";
import { TOOL_EVENTS, sameOrigin, savedKey, sendReport } from "./hook.mjs";
import { applyEdits, defaultRoots, proposeProjects, scanRepos } from "./projects.mjs";

const LIB = dirname(fileURLToPath(import.meta.url));
const HOOK_FILES = ["hook.mjs", "constants.mjs"];
const OURS = new RegExp(`${CONFIG_DIR.replace(".", "\\.")}[\\\\/]hook\\.mjs`);

export const TOOLS = {
  "claude-code": { label: "Claude Code", bin: "claude", dir: ".claude", hooksFile: ".claude/settings.json" },
  codex: { label: "Codex", bin: "codex", dir: ".codex", hooksFile: ".codex/hooks.json" },
  "gemini-cli": { label: "Gemini CLI", bin: "gemini", dir: ".gemini", hooksFile: ".gemini/settings.json" },
};

const home = (...parts) => join(homedir(), ...parts);
const configDir = () => home(CONFIG_DIR);

// ---------- pure parts (tests/merge.test.mjs) ----------

/** The command a tool runs for one event. Absolute node path, so apps launched outside a shell still find node. */
export const hookCommand = (tool, event, { node = process.execPath, hook = join(configDir(), "hook.mjs") } = {}) => `"${node}" "${hook}" ${tool} ${event}`;

const isOurs = (handler) => typeof handler?.command === "string" && OURS.test(handler.command);

/**
 * Removes our handlers from a settings object's `hooks` (Claude Code, Codex hooks.json and Gemini CLI share the
 * event -> [{matcher?, hooks: [handler]}] shape), then adds one group per event unless `remove`. Other hooks stay.
 */
export function mergeHooks(settings, tool, { remove = false, command = (event) => hookCommand(tool, event) } = {}) {
  const next = structuredClone(settings ?? {});
  const hooks = next.hooks && typeof next.hooks === "object" && !Array.isArray(next.hooks) ? next.hooks : {};
  for (const [name, groups] of Object.entries(hooks)) {
    if (!Array.isArray(groups)) continue;
    const kept = groups
      .map((group) => (Array.isArray(group?.hooks) ? { ...group, hooks: group.hooks.filter((handler) => !isOurs(handler)) } : group))
      .filter((group) => !Array.isArray(group?.hooks) || group.hooks.length > 0);
    if (kept.length) hooks[name] = kept;
    else delete hooks[name];
  }
  if (!remove) {
    for (const [name, event] of Object.entries(TOOL_EVENTS[tool])) {
      const handler = { type: "command", command: command(event) };
      if (tool === "gemini-cli") handler.name = `${NAME}-${event}`;
      (hooks[name] ??= []).push({ hooks: [handler] });
    }
  }
  if (Object.keys(hooks).length) next.hooks = hooks;
  else delete next.hooks;
  return next;
}

/** An `mcpServers` entry in a JSON settings file (Gemini CLI settings, a repository's .mcp.json). */
export function mergeMcpServers(settings, entry, { remove = false } = {}) {
  const next = structuredClone(settings ?? {});
  const servers = { ...(next.mcpServers ?? {}) };
  if (remove) delete servers[NAME];
  else servers[NAME] = entry;
  if (Object.keys(servers).length) next.mcpServers = servers;
  else delete next.mcpServers;
  return next;
}

export const geminiMcp = (url, key) => ({ httpUrl: `${url}/mcp`, headers: { Authorization: `Bearer ${key}` } });

const tomlString = (value) => JSON.stringify(String(value));

const TOML_ESCAPES = { b: "\b", t: "\t", n: "\n", f: "\f", r: "\r", '"': '"', "\\": "\\" };

/** The value of a TOML basic string's body, or null when an escape is invalid. */
function unescapeToml(body) {
  let out = "";
  for (let i = 0; i < body.length; i++) {
    if (body[i] !== "\\") {
      out += body[i];
      continue;
    }
    const next = body[++i];
    if (TOML_ESCAPES[next]) out += TOML_ESCAPES[next];
    else if (next === "u" || next === "U") {
      const hex = body.slice(i + 1, i + (next === "u" ? 5 : 9));
      if (!/^[0-9a-fA-F]+$/.test(hex) || hex.length !== (next === "u" ? 4 : 8)) return null;
      out += String.fromCodePoint(parseInt(hex, 16));
      i += hex.length;
    } else return null;
  }
  return out;
}

/**
 * The decoded key of a TOML table header line, as its components: [a."b c".'d'] gives ["a", "b c", "d"]. Bare keys,
 * basic strings (with escapes) and literal strings; whitespace around dots is allowed. Null when the line isn't one.
 */
export function tomlHeader(line) {
  const text = String(line);
  let i = text.search(/\S/);
  if (i < 0 || text[i] !== "[") return null;
  const array = text[i + 1] === "[";
  i += array ? 2 : 1;
  const skip = () => {
    while (text[i] === " " || text[i] === "\t") i++;
  };
  const parts = [];
  for (;;) {
    skip();
    let part;
    if (text[i] === '"') {
      const match = text.slice(i).match(/^"((?:[^"\\]|\\.)*)"/);
      if (!match) return null;
      part = unescapeToml(match[1]);
      if (part === null) return null;
      i += match[0].length;
    } else if (text[i] === "'") {
      const end = text.indexOf("'", i + 1);
      if (end < 0) return null;
      part = text.slice(i + 1, end);
      i = end + 1;
    } else {
      const match = text.slice(i).match(/^[A-Za-z0-9_-]+/);
      if (!match) return null;
      part = match[0];
      i += part.length;
    }
    parts.push(part);
    skip();
    if (text[i] === ".") {
      i++;
      continue;
    }
    break;
  }
  if (!text.startsWith(array ? "]]" : "]", i)) return null;
  i += array ? 2 : 1;
  skip();
  return i === text.length || text[i] === "#" || text[i] === "\r" ? parts : null;
}

/** Codex config.toml: drops our [mcp_servers.<name>] table (to the next table header) and appends a fresh one. */
export function mergeCodexToml(text, { url, key, remove = false }) {
  const marker = `# ${PRODUCT} (${PACKAGE})`;
  const kept = [];
  let skipping = false;
  for (const line of String(text ?? "").split("\n")) {
    const header = tomlHeader(line);
    if (header) skipping = header[0] === "mcp_servers" && header[1] === NAME;
    if (!skipping && line.trim() !== marker) kept.push(line);
  }
  let out = kept.join("\n").replace(/\s+$/, "");
  if (!remove) out += `${out ? "\n\n" : ""}${marker}\n[mcp_servers.${NAME}]\nurl = ${tomlString(`${url}/mcp`)}\nhttp_headers = { Authorization = ${tomlString(`Bearer ${key}`)} }`;
  return out ? `${out}\n` : "";
}

/** True when the Claude Code plugin is enabled in these settings; it then supplies the hooks and MCP server. */
export const pluginEnabled = (settings) => Object.entries(settings?.enabledPlugins ?? {}).some(([id, on]) => on === true && id.startsWith(`${NAME}@`));

export function parseArgs(argv) {
  const opts = { tools: null, account: null, keys: {}, url: null, repo: null, scan: [], hooks: true, mcp: true, projects: true, browser: true, yes: false, dry: false, uninstall: false, help: false };
  for (let i = 0; i < argv.length; i++) {
    const [flag, inline] = argv[i].split(/=(.*)/s);
    const value = () => {
      const next = inline ?? argv[++i];
      if (next === undefined || next === "") throw new Error(`${flag} needs a value.`);
      return next;
    };
    if (flag === "--tools") opts.tools = value().split(",").map((tool) => tool.trim()).filter(Boolean);
    else if (flag === "--account") opts.account = value();
    else if (flag === "--url") opts.url = value();
    else if (flag === "--repo") opts.repo = value();
    else if (flag === "--scan") opts.scan.push(value());
    else if (flag.startsWith("--key-")) opts.keys[flag.slice(6)] = value();
    else if (flag === "--no-hooks") opts.hooks = false;
    else if (flag === "--no-mcp") opts.mcp = false;
    else if (flag === "--no-projects") opts.projects = false;
    else if (flag === "--no-browser") opts.browser = false;
    else if (flag === "--yes" || flag === "-y") opts.yes = true;
    else if (flag === "--dry-run") opts.dry = true;
    else if (flag === "--uninstall") opts.uninstall = true;
    else if (flag === "--help" || flag === "-h") opts.help = true;
    else throw new Error(`Unknown option ${flag}. Run ${NAME} --help to see the options.`);
  }
  for (const tool of [...(opts.tools ?? []), ...Object.keys(opts.keys)]) if (!TOOLS[tool]) throw new Error(`Unknown tool ${tool}. Use ${Object.keys(TOOLS).join(", ")}.`);
  if (opts.url && !/^https?:\/\/[^/\s]+/i.test(opts.url)) throw new Error(`--url must start with https:// (got ${opts.url}).`);
  return opts;
}

// ---------- files ----------

/** A sortable timestamp with milliseconds, for backup names. */
const backupStamp = () => new Date().toISOString().replace(/[-:]/g, "").replace("Z", "");

/**
 * Saves `text` as a backup of `path`, owner-only (settings files can hold keys), under a name no earlier backup has:
 * <path>.bak-<name>-<stamp>, then -2, -3... if that exists. An existing backup is never overwritten. Returns its path.
 */
export function writeBackup(path, text, stamp = backupStamp()) {
  for (let n = 1; ; n++) {
    const target = `${path}.bak-${NAME}-${stamp}${n > 1 ? `-${n}` : ""}`;
    try {
      writeFileSync(target, text, { mode: 0o600, flag: "wx" });
      chmodSync(target, 0o600);
      return target;
    } catch (error) {
      if (error.code !== "EEXIST" || n >= 1000) throw error;
    }
  }
}

/** Writes that back up once per run, skip unchanged content and only describe themselves in a dry run. */
class Files {
  constructor(dry) {
    this.dry = dry;
    this.stamp = backupStamp();
    this.backedUp = new Set();
  }

  readText(path) {
    try {
      return readFileSync(path, "utf8");
    } catch {
      return null;
    }
  }

  readJson(path) {
    const text = this.readText(path);
    if (text === null || !text.trim()) return {};
    try {
      return JSON.parse(text);
    } catch {
      throw new Error(`${path} isn't plain JSON, so it was left alone. Fix or move it, then run this again.`);
    }
  }

  /** `secret` marks a file that holds a key: it, its backup and any folder created for it are owner-only. */
  writeText(path, text, { mode, backup = true, secret = false } = {}) {
    const before = this.readText(path);
    if (before === text) return false;
    if (this.dry) {
      console.log(`  would ${before === null ? "create" : "update"} ${path}`);
      return true;
    }
    if (secret) mode = 0o600;
    mkdirSync(dirname(path), secret ? { recursive: true, mode: 0o700 } : { recursive: true });
    const saveBackup = before !== null && backup && !this.backedUp.has(path); // the first copy is the original
    if (saveBackup) {
      writeBackup(path, before, this.stamp);
      this.backedUp.add(path);
    }
    writeFileSync(path, text, mode ? { mode } : undefined);
    if (mode) chmodSync(path, mode);
    console.log(`  ${before === null ? "created" : "updated"} ${path}${saveBackup ? " (backup saved)" : ""}`);
    return true;
  }

  writeJson(path, value, options) {
    return this.writeText(path, `${JSON.stringify(value, null, 2)}\n`, options);
  }

  /** Writes a JSON file through `change`, but never creates one just to say nothing. */
  updateJson(path, change, { create = true, secret = false } = {}) {
    if (!create && !existsSync(path)) return false;
    return this.writeJson(path, change(this.readJson(path)), { secret });
  }

  remove(path) {
    if (!existsSync(path)) return;
    if (this.dry) return console.log(`  would remove ${path}`);
    rmSync(path);
    console.log(`  removed ${path}`);
  }

  copyHook(dir) {
    for (const file of HOOK_FILES) this.writeText(join(dir, file), readFileSync(join(LIB, file), "utf8"), { backup: false });
  }
}

function onPath(bin) {
  for (const dir of (process.env.PATH ?? "").split(delimiter)) {
    for (const name of process.platform === "win32" ? [`${bin}.cmd`, `${bin}.exe`, bin] : [bin]) if (dir && existsSync(join(dir, name))) return true;
  }
  return false;
}

const redact = (arg) => arg.replace(/Bearer \S+/, "Bearer <key>");

function run(files, bin, args, { quiet = false } = {}) {
  if (files.dry) return console.log(`  would run: ${bin} ${args.map((arg) => (/\s/.test(arg) ? `"${redact(arg)}"` : arg)).join(" ")}`);
  try {
    execFileSync(bin, args, { stdio: ["ignore", "ignore", "pipe"], timeout: 30_000 });
    return true;
  } catch (error) {
    if (!quiet) throw new Error(`${bin} ${args.slice(0, 3).join(" ")} failed: ${String(error.stderr ?? error.message).trim().slice(0, 200)}`);
    return false;
  }
}

// ---------- the service ----------

async function request(method, url, { key, body, timeout = 15_000 } = {}) {
  const headers = { Accept: "application/json" };
  if (body) headers["Content-Type"] = "application/json";
  if (key) headers.Authorization = `Bearer ${key}`;
  const response = await fetch(url, { method, headers, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(timeout) });
  return { status: response.status, body: await response.json().catch(() => ({})) };
}

/**
 * The sign-in link the server sent, if it is a plain http(s) link on that server's own origin; else null. It is shown
 * to the person and opened in their browser, so it must not point anywhere else or carry anything but a URL.
 */
export function verifyUrl(value, server) {
  if (typeof value !== "string") return null;
  let url;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if (!/^https?:$/.test(url.protocol) || url.username || url.password || !sameOrigin(url.href, server)) return null;
  return url.href;
}

/** Opens a link without a shell: nothing in it can be read as a command. */
function openBrowser(url) {
  const [bin, args] = process.platform === "darwin" ? ["open", [url]] : process.platform === "win32" ? ["rundll32.exe", ["url.dll,FileProtocolHandler", url]] : ["xdg-open", [url]];
  try {
    spawn(bin, args, { detached: true, stdio: "ignore", windowsHide: true, shell: false }).on("error", () => {}).unref();
  } catch {}
}

const wait = (seconds) => new Promise((done) => setTimeout(done, seconds * 1000));

/** Device sign-in: one request per tool and account, approved in the browser, each answered with its own key. */
async function signIn(url, requests, { browser }) {
  const started = [];
  for (const item of requests) {
    const { status, body } = await request("POST", `${url}/api/v1/device/start`, { body: { tool: item.tool, account: item.account, machine: item.machine } });
    if (status >= 300 || !body.device_code || !body.verify_url) throw new Error(`${PRODUCT} answered ${status} when asked to start sign-in${body.error ? ` (${body.error})` : ""}.`);
    const link = verifyUrl(body.verify_url, url);
    if (!link) throw new Error(`${PRODUCT} sent a sign-in link that isn't a plain link on ${new URL(url).origin}, so it wasn't shown or opened.`);
    started.push({ ...item, ...body, verify_url: link });
  }
  console.log(`\nSign in to ${PRODUCT} in your browser and confirm ${started.length === 1 ? "this code" : "each code"}:\n`);
  for (const item of started) console.log(`    ${item.user_code}    ${item.label}    ${item.verify_url}`);
  if (browser) for (const item of started) openBrowser(item.verify_url);
  console.log("\nWaiting for you to confirm...");
  return Promise.all(started.map(async (item) => {
    const until = Date.now() + (item.expires_in ?? 600) * 1000;
    let interval = item.interval ?? 5;
    while (Date.now() < until) {
      await wait(interval);
      const { status, body } = await request("POST", `${url}/api/v1/device/poll`, { body: { device_code: item.device_code } }).catch(() => ({ status: 0, body: {} }));
      if (status === 200 && body.key) {
        console.log(`  ${item.label}: confirmed`);
        return { ...item, key: body.key, workspace: body.workspace };
      }
      if (status === 410) throw new Error(`${item.label}: the code was declined or expired. Run this again for a new one.`);
      if (status === 429) interval += 5;
    }
    throw new Error(`${item.label}: the code expired before it was confirmed. Run this again for a new one.`);
  }));
}

// ---------- per tool ----------

function claudeMcpCommand(url, key) {
  return ["mcp", "add", "--transport", "http", "--scope", "user", NAME, `${url}/mcp`, "--header", `Authorization: Bearer ${key}`];
}

/** Hooks and MCP for one tool. Returns what the test report says about each. */
function installTool(files, tool, { url, key, hooks, mcp }) {
  const settingsPath = home(TOOLS[tool].hooksFile);
  const status = { hooks: hooks ? "installed" : "skipped", mcp: mcp ? "added" : "skipped" };
  if (tool === "claude-code" && pluginEnabled(files.readJson(settingsPath))) {
    // The plugin brings its own hooks and MCP server; ours would report every session twice.
    files.updateJson(settingsPath, (settings) => mergeHooks(settings, tool, { remove: true }), { create: false });
    if (onPath("claude")) run(files, "claude", ["mcp", "remove", "--scope", "user", NAME], { quiet: true });
    return { hooks: `from the ${NAME} plugin`, mcp: `from the ${NAME} plugin` };
  }
  // Gemini CLI's settings and Codex's config.toml hold the key in the MCP entry, so they are written owner-only.
  const secret = tool === "gemini-cli" && mcp;
  if (hooks) files.updateJson(settingsPath, (settings) => mergeHooks(settings, tool), { secret });
  if (!mcp) return status;
  if (tool === "gemini-cli") files.updateJson(settingsPath, (settings) => mergeMcpServers(settings, geminiMcp(url, key)), { secret: true });
  else if (tool === "codex") {
    const path = home(".codex", "config.toml");
    files.writeText(path, mergeCodexToml(files.readText(path), { url, key }), { secret: true });
  } else if (!onPath("claude")) {
    console.log(`  claude isn't on PATH. To add the MCP server later, run:\n    claude ${claudeMcpCommand(url, "<key from ~/" + CONFIG_DIR + "/config.json>").map((arg) => (/\s/.test(arg) ? `"${arg}"` : arg)).join(" ")}`);
    status.mcp = "not added (claude isn't on PATH; command printed above)";
  } else {
    if (!files.dry) run(files, "claude", ["mcp", "remove", "--scope", "user", NAME], { quiet: true });
    run(files, "claude", claudeMcpCommand(url, key));
  }
  if (tool === "codex" && hooks) status.hooks = "installed (open Codex and run /hooks once to trust them)";
  return status;
}

function uninstallTool(files, tool) {
  const settingsPath = home(TOOLS[tool].hooksFile);
  files.updateJson(settingsPath, (settings) => mergeHooks(settings, tool, { remove: true }), { create: false });
  if (tool === "gemini-cli") files.updateJson(settingsPath, (settings) => mergeMcpServers(settings, null, { remove: true }), { create: false });
  if (tool === "codex") {
    const toml = home(".codex", "config.toml");
    if (existsSync(toml)) files.writeText(toml, mergeCodexToml(files.readText(toml), { remove: true }));
  }
  if (tool === "claude-code" && onPath("claude")) run(files, "claude", ["mcp", "remove", "--scope", "user", NAME], { quiet: true });
}

function removeHookFiles(files, dir) {
  for (const file of HOOK_FILES) files.remove(join(dir, file));
  try {
    if (!files.dry && existsSync(dir) && readdirSync(dir).length === 0) rmdirSync(dir);
  } catch {}
}

// ---------- cloud sessions: one repository carries the hook ----------

/** Project hooks that run only when CLAUDE_CODE_REMOTE=true, so they never double-report a local session. */
export const repoHookCommand = (event) => `node "$CLAUDE_PROJECT_DIR/${CONFIG_DIR}/hook.mjs" claude-code ${event} --cloud-only`;

export const repoMcp = (url) => ({ type: "http", url: `\${${ENV}_URL:-${url}}/mcp`, headers: { Authorization: `Bearer \${${ENV}_KEY:-}` } });

async function connectRepo(files, opts, config, url) {
  const root = resolve(opts.repo);
  if (!existsSync(join(root, ".git"))) throw new Error(`${root} isn't a git repository.`);
  const settingsPath = join(root, ".claude", "settings.json");
  const mcpPath = join(root, ".mcp.json");
  console.log(`${PRODUCT} for cloud sessions in ${root}`);
  if (opts.uninstall) {
    files.updateJson(settingsPath, (settings) => mergeHooks(settings, "claude-code", { remove: true }), { create: false });
    files.updateJson(mcpPath, (settings) => mergeMcpServers(settings, null, { remove: true }), { create: false });
    removeHookFiles(files, join(root, CONFIG_DIR));
    console.log(`\nRemoved. Commit the change, and delete ${ENV}_KEY from the cloud environment.`);
    return;
  }
  if (opts.hooks) {
    files.copyHook(join(root, CONFIG_DIR));
    files.updateJson(settingsPath, (settings) => mergeHooks(settings, "claude-code", { command: repoHookCommand }));
  }
  if (opts.mcp) files.updateJson(mcpPath, (settings) => mergeMcpServers(settings, repoMcp(url)));

  const account = opts.account ?? process.env[`${ENV}_ACCOUNT`] ?? "cloud";
  const slot = `claude-code/${account}`;
  let key = opts.keys["claude-code"] ?? keyFor(config, slot, url);
  if (opts.keys["claude-code"]) {
    config.keys = { ...config.keys, [slot]: { key, url } };
    saveConfig(files, config);
  } else if (!key && !files.dry) {
    const [signed] = await signIn(url, [{ tool: "claude-code", account, machine: "cloud", label: `Claude Code · cloud · ${account}` }], opts);
    key = signed.key;
    config.keys = { ...config.keys, [slot]: { key, url } };
    saveConfig(files, config);
  }
  const host = new URL(url).host;
  const commit = [...(opts.hooks ? [`${CONFIG_DIR}/`, ".claude/settings.json"] : []), ...(opts.mcp ? [".mcp.json"] : [])];
  console.log(`\nNext:${commit.length ? `\n  1. Commit ${commit.join(", ").replace(/, ([^,]*)$/, " and $1")}.` : ""}`);
  // The account is always spelled out, so the hook in the cloud reports the account this key was issued for.
  console.log(`  ${commit.length ? 2 : 1}. In the cloud environment's settings, set ${ENV}_KEY=${key ?? "<key>"} and ${ENV}_ACCOUNT=${account}${url !== DEFAULT_URL ? ` and ${ENV}_URL=${url}` : ""}.`);
  console.log(`  ${commit.length ? 3 : 2}. Allow network access to ${host}.`);
  console.log(`Local sessions in this repository are unaffected: the hooks run only in the cloud.`);
}

// ---------- main ----------

/** The saved key for this slot, only if the server at `url` issued it; a key is never sent to another server. */
function keyFor(config, slot, url) {
  const saved = savedKey(config, slot);
  return saved && sameOrigin(url, saved.url) ? saved.key : undefined;
}

function saveConfig(files, config) {
  const dir = configDir();
  if (!files.dry) {
    mkdirSync(dir, { recursive: true, mode: 0o700 });
    chmodSync(dir, 0o700);
  }
  files.writeJson(join(dir, "config.json"), config, { mode: 0o600, backup: false });
}

async function addProjects(files, opts, url, key, ask) {
  const scanned = scanRepos([...defaultRoots(), ...opts.scan.map((dir) => resolve(dir))]);
  if (!scanned.length) {
    console.log(`\nProjects: no git repositories with a remote in the usual code folders. Add a folder with --scan <dir>.`);
    return "none found";
  }
  let existing = [];
  if (!files.dry) {
    const { status, body } = await request("GET", `${url}/api/v1/projects`, { key }).catch((error) => ({ status: error.message, body: {} }));
    if (status !== 200) return `not added: couldn't list existing projects (${status})`;
    existing = body.projects ?? [];
  }
  const proposals = proposeProjects(scanned, existing);
  if (!proposals.length) {
    console.log(`\nProjects: all ${scanned.length} repositories found already belong to projects.`);
    return "up to date";
  }
  console.log(`\nThese repositories aren't projects yet:\n`);
  const width = String(proposals.length).length;
  proposals.forEach((item, i) => console.log(`  ${String(i + 1).padStart(width)}. ${item.name.padEnd(24)} ${item.repo}${item.paths.length > 1 ? `  (${item.paths.length} copies)` : ""}`));
  let chosen = proposals;
  if (ask) {
    for (;;) {
      const answer = await ask.question(`\nPress Enter to add them all, type "none" to skip, or list changes like "-2 -5, 3=New name": `);
      try {
        chosen = applyEdits(proposals, answer);
        break;
      } catch (error) {
        console.log(`  ${error.message}`);
      }
    }
  } else if (!opts.yes) {
    console.log(`\nNot adding them without a yes: run again in a terminal, or with --yes to add them all.`);
    return "skipped";
  }
  if (files.dry) {
    console.log(`  would add ${chosen.length} project${chosen.length === 1 ? "" : "s"}`);
    return "dry run";
  }
  let added = 0;
  for (const item of chosen) {
    const { status, body } = await request("POST", `${url}/api/v1/projects`, { key, body: { name: item.name, repos: [item.repo] } }).catch((error) => ({ status: 0, body: { error: error.message } }));
    if (status === 200 || status === 201) added++;
    else console.log(`  ${item.name}: not added (${status}${body?.error ? `, ${body.error}` : ""})`);
  }
  return `${added} of ${chosen.length} added`;
}

export const HELP = `${PRODUCT}: one task board shared by every coding agent you run.

Usage: npx ${PACKAGE} connect [options]

Finds Claude Code, Codex and Gemini CLI, signs you in through the browser, gives each agent its own key, adds
session hooks and the MCP server, offers your git repositories as projects, and sends a test report per agent.

  --tools claude-code,codex,gemini-cli   Set up only these agents
  --account <label>                      Account label for every agent (default: asks, else "personal")
  --key-<tool> <key>                     Use an existing key instead of signing in
  --url <url>                            Another server (default ${DEFAULT_URL}, or ${ENV}_URL)
  --repo <dir>                           Set up Claude Code cloud sessions for one repository
  --scan <dir>                           Also look for repositories here (repeatable)
  --no-hooks, --no-mcp, --no-projects    Skip that part
  --no-browser                           Print the sign-in links without opening them
  --yes, -y                              Ask nothing; add every repository found as a project
  --dry-run                              Show what would change; write and send nothing
  --uninstall                            Remove the hooks and MCP entries (with --repo: from that repository)
`;

export async function connect(argv) {
  const opts = parseArgs(argv);
  if (opts.help) return console.log(HELP);
  const files = new Files(opts.dry);
  const configPath = join(configDir(), "config.json");
  const config = existsSync(configPath) ? files.readJson(configPath) : {};
  const url = (opts.url || process.env[`${ENV}_URL`] || config.url || DEFAULT_URL).replace(/\/+$/, "");
  // Keys saved before each one recorded its server were issued by the server then in config.url.
  for (const [slot, entry] of Object.entries(config.keys ?? {})) if (typeof entry === "string") config.keys[slot] = savedKey(config, slot);
  if (opts.repo) return connectRepo(files, opts, config, url);

  const machine = hostname().replace(/\.local$/, "");
  const found = Object.keys(TOOLS).filter((tool) => existsSync(home(TOOLS[tool].dir)) || onPath(TOOLS[tool].bin));
  const tools = opts.tools ?? found;
  console.log(`${PRODUCT}: ${url}   machine: ${machine}`);
  console.log(`Found: ${found.length ? found.map((tool) => TOOLS[tool].label).join(", ") : "no coding agents"}${opts.tools ? `   setting up: ${tools.map((tool) => TOOLS[tool].label).join(", ")}` : ""}`);
  if (!tools.length) return console.log(`Install Claude Code, Codex or Gemini CLI, then run this again.`);

  if (opts.uninstall) {
    for (const tool of tools) uninstallTool(files, tool);
    if (!opts.tools) removeHookFiles(files, configDir());
    console.log(`\nRemoved ${PRODUCT}'s hooks and MCP entries${files.dry ? " (dry run: nothing changed)" : ""}. Keys stay in ~/${CONFIG_DIR}/config.json until you delete it; revoke them on the ${PRODUCT} website.`);
    return;
  }

  const ask = opts.yes || !process.stdin.isTTY ? null : createInterface({ input: process.stdin, output: process.stdout });
  try {
    config.url = url;
    config.tools ??= {};
    config.keys ??= {};
    for (const tool of tools) {
      const fallback = opts.account ?? config.tools[tool]?.account ?? "personal";
      const answer = ask && !opts.account ? (await ask.question(`Account label for ${TOOLS[tool].label} (e.g. personal, work) [${fallback}]: `)).trim() : "";
      const account = (answer || fallback).slice(0, 80);
      config.tools[tool] = { ...config.tools[tool], account };
      if (opts.keys[tool]) config.keys[`${tool}/${account}`] = { key: opts.keys[tool], url };
    }
    const label = (tool) => `${TOOLS[tool].label} · ${machine} · ${config.tools[tool].account}`;
    const slot = (tool) => `${tool}/${config.tools[tool].account}`;
    const key = (tool) => keyFor(config, slot(tool), url);

    // A key saved for another server is left for that server; this one signs in afresh.
    const unsigned = tools.filter((tool) => !key(tool));
    const fresh = new Set();
    if (unsigned.length && files.dry) console.log(`Would sign in for: ${unsigned.map(label).join("; ")}`);
    else if (unsigned.length) {
      const signed = await signIn(url, unsigned.map((tool) => ({ tool, account: config.tools[tool].account, machine, label: label(tool) })), opts);
      for (const item of signed) {
        config.keys[slot(item.tool)] = { key: item.key, url };
        if (item.workspace) config.workspace = item.workspace;
        fresh.add(item.tool);
      }
    }

    saveConfig(files, config);
    if (opts.hooks) files.copyHook(configDir());

    const results = {};
    for (const tool of tools) {
      console.log(`\n${label(tool)}`);
      results[tool] = installTool(files, tool, { url, key: key(tool) ?? "<key>", hooks: opts.hooks, mcp: opts.mcp });
    }

    const projects = opts.projects ? await addProjects(files, opts, url, key(tools[0]), ask) : "skipped";
    if (files.dry) return console.log("\nDry run: nothing was written or sent.");

    console.log(`\nTest report`);
    for (const tool of tools) {
      const body = { session_key: `${NAME}-connect-${machine}-${tool}`.slice(0, 200), tool, account: config.tools[tool].account, machine, surface: "local", summary: `Connected with ${NAME} connect.` };
      let session;
      try {
        const answer = await sendReport(url, key(tool), { ...body, event: "start" }, 10_000);
        await sendReport(url, key(tool), { ...body, event: "end" }, 10_000);
        session = `reached ${PRODUCT}${answer?.session?.id ? ` (session ${answer.session.id})` : ""}`;
      } catch (error) {
        session = `FAILED: ${error.message}`;
      }
      const { hooks, mcp } = results[tool];
      console.log(`  ${label(tool)}\n    key: ${fresh.has(tool) ? "new" : "saved"}   hooks: ${hooks}   MCP: ${mcp}\n    test session: ${session}`);
    }
    console.log(`  Projects: ${projects}`);
    if (tools.includes("claude-code") && !results["claude-code"].hooks.startsWith("from")) console.log(`\nTip: in Claude Code the plugin can do this instead, and adds a short skill: claude plugin marketplace add ${MARKETPLACE_REPO}, then claude plugin install ${NAME}@${MARKETPLACE}`);
    console.log(`Restart open agent sessions to pick up the changes.`);
  } finally {
    ask?.close();
  }
}
