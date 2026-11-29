// Checks that the two plugin catalogs, each kit's manifests and its skill folders agree, so an
// install command on the site can't point at a plugin or skill that isn't there, and that every copy of
// Keen's page files in another skill matches Keen's (scripts/sync-page.mjs).
//   node scripts/check-catalog.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { drift } from "./sync-page.mjs";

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

// Both catalogs list the same plugins at the same paths.
for (const name of new Set([...claudeByName.keys(), ...codexByName.keys()])) {
  const c = claudeByName.get(name), x = codexByName.get(name);
  if (!c) { fail(`${name} is in the Codex catalog but not the Claude Code catalog`); continue; }
  if (!x) { fail(`${name} is in the Claude Code catalog but not the Codex catalog`); continue; }
  if (norm(c.source) !== norm(x.source?.path || "")) fail(`${name}: catalogs point at different folders (${c.source} vs ${x.source?.path})`);
}

// Every kit folder with a plugin is listed in the catalogs.
for (const kit of fs.readdirSync(path.join(root, "kits"))) {
  if (exists(`kits/${kit}/plugins/${kit}`) && !claudeByName.has(kit)) fail(`kits/${kit} has a plugin that no catalog lists`);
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
  for (const [label, file, cat] of [["Claude Code", ".claude-plugin/plugin.json", p], ["Codex", ".codex-plugin/plugin.json", codexByName.get(p.name)]]) {
    if (!cat) continue;
    const mf = `${dir}/${file}`;
    if (!exists(mf)) { fail(`${p.name}: ${label} lists it, but ${mf} is missing`); continue; }
    const m = read(mf);
    if (m.name !== p.name) fail(`${mf}: name is ${m.name}, catalog says ${p.name}`);
    if (p.version && m.version !== p.version) fail(`${mf}: version ${m.version}, catalog says ${p.version}`);
    if (p.description && m.description !== p.description) fail(`${mf}: description differs from the catalog`);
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
  }
}

// The same skill name in two kits would make `npx skills add --skill <name>` ambiguous.
const seen = new Map();
for (const p of claude.plugins) {
  const sdir = path.join(root, norm(p.source), "skills");
  if (!fs.existsSync(sdir)) continue;
  for (const s of fs.readdirSync(sdir)) {
    if (seen.has(s)) fail(`skill ${s} is in both ${seen.get(s)} and ${p.name}`);
    else seen.set(s, p.name);
  }
}


// The single-plugin candidate has its own catalogs under plugin/, so it can be installed and judged while the
// five kits above stay the public install. Its skills repeat names from the kits on purpose until it replaces them.
const CAND = "plugin";
if (exists(`${CAND}/.claude-plugin/marketplace.json`)) {
  const cats = [["Claude Code", ".claude-plugin/marketplace.json", ".claude-plugin/plugin.json", (e) => e.source],
    ["Codex", ".agents/plugins/marketplace.json", ".codex-plugin/plugin.json", (e) => e.source?.path],
    ["Cursor", ".cursor-plugin/marketplace.json", ".cursor-plugin/plugin.json", (e) => e.source]];
  const lead = read(`${CAND}/.claude-plugin/marketplace.json`).plugins;
  for (const [label, catFile, mfFile, src] of cats) {
    if (!exists(`${CAND}/${catFile}`)) { fail(`${CAND}/${catFile} is missing (${label} candidate catalog)`); continue; }
    const entries = read(`${CAND}/${catFile}`).plugins;
    for (const p of lead) {
      const e = entries.find((x) => x.name === p.name);
      if (!e) { fail(`${CAND}/${catFile}: ${p.name} is missing`); continue; }
      const dir = `${CAND}/${norm(src(e) || "")}`;
      if (norm(src(e) || "") !== norm(p.source)) fail(`${CAND}/${catFile}: ${p.name} points at ${src(e)}, not ${p.source}`);
      if (!exists(`${dir}/${mfFile}`)) { fail(`${dir}/${mfFile} is missing`); continue; }
      const m = read(`${dir}/${mfFile}`);
      if (m.name !== p.name || m.version !== p.version || m.description !== p.description) fail(`${dir}/${mfFile}: name, version or description differs from the candidate catalog`);
    }
  }
  for (const p of lead) {
    const sdir = path.join(root, CAND, norm(p.source), "skills");
    for (const s of fs.existsSync(sdir) ? fs.readdirSync(sdir) : []) {
      const full = path.join(sdir, s);
      if (!fs.statSync(full).isDirectory()) continue;
      const file = path.join(full, "SKILL.md");
      if (!fs.existsSync(file)) { fail(`${CAND}/${norm(p.source)}/skills/${s} has no SKILL.md`); continue; }
      if (frontmatterName(file) !== s) fail(`${CAND}/${norm(p.source)}/skills/${s}/SKILL.md: name does not match the folder`);
      const text = fs.readFileSync(file, "utf8");
      if (!/^disable-model-invocation: true$/m.test(text)) fail(`${CAND}/${norm(p.source)}/skills/${s}: every candidate command is typed-only (disable-model-invocation: true)`);
      const oa = path.join(full, "agents/openai.yaml");
      if (!fs.existsSync(oa) || !/^  allow_implicit_invocation: false$/m.test(fs.readFileSync(oa, "utf8"))) fail(`${CAND}/${norm(p.source)}/skills/${s}: agents/openai.yaml must set allow_implicit_invocation: false`);
      skills++;
    }
  }

  // Until the candidate replaces the kits, CI runs each script's tests in the kit. The candidate's copies must
  // therefore be the same bytes, so those tests cover what the candidate ships.
  const kitScripts = { experience: "kits/experience-architecture/plugins/experience-architecture/scripts" };
  for (const kit of fs.readdirSync(path.join(root, "kits"))) {
    const ks = path.join(root, "kits", kit, "plugins", kit, "skills");
    if (fs.existsSync(ks)) for (const s of fs.readdirSync(ks)) if (fs.existsSync(path.join(ks, s, "scripts"))) kitScripts[s] ??= `kits/${kit}/plugins/${kit}/skills/${s}/scripts`;
  }
  const files = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? files(path.join(d, e.name)).map((f) => `${e.name}/${f}`) : [e.name]);
  for (const [skill, from] of Object.entries(kitScripts)) {
    const mine = path.join(root, CAND, "agent-kit/skills", skill, "scripts");
    if (!fs.existsSync(mine)) continue;
    for (const f of files(mine)) {
      const theirs = path.join(root, from, f);
      if (!fs.existsSync(theirs)) fail(`${CAND}/agent-kit/skills/${skill}/scripts/${f} has no counterpart in ${from}`);
      else if (!fs.readFileSync(theirs).equals(fs.readFileSync(path.join(mine, f)))) fail(`${CAND}/agent-kit/skills/${skill}/scripts/${f} differs from ${from}/${f}; change both together`);
    }
  }
}

// A skill outside Keen that publishes to the AtlasScope page carries an exact copy of Keen's page files.
drift(root).forEach(fail);

if (problems.length) {
  console.error(problems.map((p) => `- ${p}`).join("\n"));
  process.exit(1);
}
console.log(`Catalogs OK: ${claude.plugins.length} plugins, ${skills} skills, both catalogs agree.`);
