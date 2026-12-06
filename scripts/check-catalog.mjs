// Checks that the three plugin catalogs (Claude Code, Codex, Cursor), the plugin's manifests and its skill
// folders agree, so an install command on the site can't point at a plugin or skill that isn't there, that
// every command waits to be typed, and that every copy of Keen's page files in another skill matches Keen's
// (scripts/sync-page.mjs).
//   node scripts/check-catalog.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { drift, unbranded } from "./sync-page.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => JSON.parse(fs.readFileSync(path.join(root, p), "utf8"));
const exists = (p) => fs.existsSync(path.join(root, p));
const problems = [];
const fail = (msg) => problems.push(msg);

const claude = read(".claude-plugin/marketplace.json");
const codex = read(".agents/plugins/marketplace.json");
const claudeByName = new Map(claude.plugins.map((p) => [p.name, p]));
const codexByName = new Map(codex.plugins.map((p) => [p.name, p]));
// Catalog paths are POSIX on every OS; path.normalize would turn them into backslashes on Windows.
const norm = (p) => path.posix.normalize(p).replace(/\/$/, "");

// AtlasScope is a separate, opt-in Claude Code plugin whose job is to run on its own: session hooks that report to a
// hosted task board, an MCP server and a habit skill the agent loads itself. Every other plugin keeps AtlasSkills'
// promise: nothing runs or starts unless a command is typed.
const ALWAYS_ON = new Set(["atlasscope"]);
// A plugin with only a Claude Code manifest is listed only in the Claude Code catalog.
const claudeOnly = (p) => !exists(`${norm(p.source)}/.codex-plugin/plugin.json`) && !exists(`${norm(p.source)}/.cursor-plugin/plugin.json`);

// Both catalogs list the same plugins at the same paths.
for (const name of new Set([...claudeByName.keys(), ...codexByName.keys()])) {
  const c = claudeByName.get(name), x = codexByName.get(name);
  if (!c) { fail(`${name} is in the Codex catalog but not the Claude Code catalog`); continue; }
  if (!x && claudeOnly(c)) continue;
  if (!x) { fail(`${name} is in the Claude Code catalog but not the Codex catalog`); continue; }
  if (norm(c.source) !== norm(x.source?.path || "")) fail(`${name}: catalogs point at different folders (${c.source} vs ${x.source?.path})`);
}

// Cursor's catalog lists the same plugins, at the same folders and versions.
const cursor = read(".cursor-plugin/marketplace.json");
const cursorByName = new Map(cursor.plugins.map((p) => [p.name, p]));
for (const name of new Set([...claudeByName.keys(), ...cursorByName.keys()])) {
  const c = claudeByName.get(name), u = cursorByName.get(name);
  if (c && !u && claudeOnly(c)) continue;
  if (!c || !u) { fail(`${name} is missing from the ${c ? "Cursor" : "Claude Code"} catalog`); continue; }
  if (norm(c.source) !== norm(u.source)) fail(`${name}: Cursor catalog points at ${u.source}, Claude Code at ${c.source}`);
  if (c.version !== u.version) fail(`${name}: Cursor catalog says version ${u.version}, Claude Code says ${c.version}`);
  if (c.description !== u.description) fail(`${name}: Cursor catalog description differs from the Claude Code catalog`);
}

const frontmatterName = (file) => {
  const m = fs.readFileSync(file, "utf8").match(/^---\n([\s\S]*?)\n---/);
  const n = m && m[1].match(/^name:\s*["']?([^"'\n]+?)["']?\s*$/m);
  return n ? n[1] : null;
};

let skills = 0;
for (const p of claude.plugins) {
  const dir = norm(p.source);
  if (!exists(dir)) { fail(`${p.name}: folder ${dir} doesn't exist`); continue; }
  // Each catalog has a manifest whose name, version and description match the Claude Code catalog.
  for (const [label, file, cat] of [["Claude Code", ".claude-plugin/plugin.json", p], ["Codex", ".codex-plugin/plugin.json", codexByName.get(p.name)], ["Cursor", ".cursor-plugin/plugin.json", cursorByName.get(p.name)]]) {
    if (!cat) continue;
    const mf = `${dir}/${file}`;
    if (!exists(mf)) { fail(`${p.name}: ${label} lists it, but ${mf} is missing`); continue; }
    const m = read(mf);
    if (m.name !== p.name) fail(`${mf}: name is ${m.name}, catalog says ${p.name}`);
    if (p.version && m.version !== p.version) fail(`${mf}: version ${m.version}, catalog says ${p.version}`);
    if (p.description && m.description !== p.description) fail(`${mf}: description differs from the catalog`);
    // Hooks are not declared in a manifest (the one page check lives in hooks/, checked below), and no install-time
    // settings. AtlasScope (ALWAYS_ON) is the separate, opt-in plugin whose whole job is session hooks.
    if (!ALWAYS_ON.has(p.name) && (m.hooks || m.userConfig)) fail(`${mf}: the plugin ships no hooks and no install-time settings`);
  }
  // One hook only, approved as an exception to "nothing runs unless typed": the page check, after a write or an
  // artifact publish, which speaks only about pages an AtlasSkills command made. Anything more is a product decision.
  if (!ALWAYS_ON.has(p.name) && exists(`${dir}/hooks`)) {
    const files = fs.readdirSync(path.join(root, dir, "hooks")).sort().join(",");
    if (files !== "hooks.json,page-check.mjs") fail(`${dir}/hooks: holds ${files}; only the page check (hooks.json, page-check.mjs) is allowed`);
    else {
      const h = JSON.parse(fs.readFileSync(path.join(root, dir, "hooks/hooks.json"), "utf8")).hooks || {};
      const cmds = Object.values(h).flat().flatMap((e) => e.hooks || []).map((x) => x.command);
      if (Object.keys(h).join() !== "PostToolUse" || cmds.length !== 1 || !/page-check\.mjs/.test(cmds[0])) fail(`${dir}/hooks/hooks.json: only the PostToolUse page check is allowed`);
    }
  }
  // Each skill folder has a SKILL.md whose name matches the folder.
  const sdir = path.join(root, dir, "skills");
  // The plugin directory lists only the plugin folder and blocks one without a README of 40+ words.
  const readme = path.join(root, dir, "README.md");
  if (!fs.existsSync(readme)) fail(`${dir}: no README.md in the plugin folder (the directory requires one)`);
  else if (fs.readFileSync(readme, "utf8").replace(/^```[\s\S]*?^```/gm, "").split(/\s+/).filter(Boolean).length < 40)
    fail(`${dir}/README.md: under 40 words outside code blocks (the directory requires 40)`);
  if (!fs.existsSync(sdir)) { fail(`${p.name}: no skills folder`); continue; }
  for (const s of fs.readdirSync(sdir)) {
    const full = path.join(sdir, s);
    if (!fs.statSync(full).isDirectory()) continue;
    const file = path.join(full, "SKILL.md");
    if (!fs.existsSync(file)) { fail(`${dir}/skills/${s} has no SKILL.md`); continue; }
    const n = frontmatterName(file);
    if (n !== s) fail(`${dir}/skills/${s}/SKILL.md: name is ${n ?? "missing"}, folder is ${s}`);
    skills++;
    if (ALWAYS_ON.has(p.name)) continue;
    // Every command runs only when typed, in Claude Code and in Codex.
    if (!/^disable-model-invocation: true$/m.test(fs.readFileSync(file, "utf8"))) fail(`${dir}/skills/${s}/SKILL.md: needs disable-model-invocation: true`);
    const yaml = path.join(full, "agents/openai.yaml");
    if (!fs.existsSync(yaml) || !/allow_implicit_invocation: false/.test(fs.readFileSync(yaml, "utf8"))) fail(`${dir}/skills/${s}/agents/openai.yaml: needs allow_implicit_invocation: false`);
  }
}

// The same skill name in two plugins would make `npx skills add --skill <name>` ambiguous.
const seen = new Map();
for (const p of claude.plugins) {
  const sdir = path.join(root, norm(p.source), "skills");
  if (!fs.existsSync(sdir)) continue;
  for (const s of fs.readdirSync(sdir)) {
    if (seen.has(s)) fail(`skill ${s} is in both ${seen.get(s)} and ${p.name}`);
    else seen.set(s, p.name);
  }
}

// A skill outside Keen that publishes to the AtlasScope page carries an exact copy of Keen's page files.
drift(root).forEach(fail);
unbranded(root).forEach(fail);

if (problems.length) {
  console.error(problems.map((p) => `- ${p}`).join("\n"));
  process.exit(1);
}
console.log(`Catalogs OK: ${claude.plugins.length} plugins, ${skills} skills, all three catalogs agree.`);
