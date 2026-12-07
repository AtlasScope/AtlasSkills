#!/usr/bin/env node
// Checks that tests/routing/cases.json is well formed and that every route it names exists.
// It does not run an agent: see README.md for how to run the cases and record results.
// Usage, from the repo root: node tests/routing/check.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, "../..");
const read = (p) => fs.readFileSync(path.join(root, p), "utf8");
const { cases } = JSON.parse(fs.readFileSync(path.join(here, "cases.json"), "utf8"));
const L = JSON.parse(read("library/library.json"));

const errors = [];
const fail = (msg) => errors.push(msg);

// Skills shipped in this repo: /name, or /plugin:name for the plugin's own namespace.
const shipped = new Set();
const skillsDir = path.join(root, "plugin/skills");
for (const s of fs.readdirSync(skillsDir)) {
  if (!fs.existsSync(path.join(skillsDir, s, "SKILL.md"))) continue;
  shipped.add("/" + s);
  shipped.add(`/atlasskills:${s}`);
}
const ids = new Set(L.entries.map((e) => e.id));
const commands = new Set(L.entries.map((e) => e.cmd).filter(Boolean));
// Recipes by title: the library's own, whether a library entry or one of the page's recipes.
const recipes = new Set([...L.entries.filter((e) => e.sec === "recipe"), ...(L.v3?.recipes || [])].map((e) => e.t));
// Keen's jobs come from the job tables in its SKILL.md, so "/keen <job>" names a job Keen really has.
const keenSkill = read("plugin/skills/keen/SKILL.md");
const keenJobs = new Set([...keenSkill.matchAll(/^\| `([a-z]+)` \|/gm)].map((m) => m[1]));
if (!keenJobs.size) fail("No jobs found in Keen's SKILL.md");
const keenJob = (r) => { const m = /^\/keen ([a-z]+)$/.exec(r); return !!m && keenJobs.has(m[1]); };
// Engineer and Method take a job after the command too: "/engineer hunt", "/method pressure".
const engineerSkill = read("plugin/skills/engineer/SKILL.md");
const jobRoutes = new Set([...(/name a job after the command \(([^)]*)\)/.exec(engineerSkill)?.[1] || "").matchAll(/`([a-z-]+)`/g)].map((m) => "/engineer " + m[1]));
if (!jobRoutes.size) fail("No jobs found in Engineer's SKILL.md");
const methodJobs = [...read("plugin/skills/method/SKILL.md").matchAll(/^\| `([a-z]+)` \|/gm)].map((m) => "/method " + m[1]);
if (!methodJobs.length) fail("No jobs found in Method's SKILL.md");
for (const j of methodJobs) jobRoutes.add(j);
// Traction names its jobs in its argument hint: [diagnose|activation|...].
const tractionJobs = (/argument-hint: "\[([a-z|]+)\]/.exec(read("plugin/skills/traction/SKILL.md"))?.[1] || "").split("|").filter(Boolean);
if (!tractionJobs.length) fail("No jobs found in Traction's SKILL.md");
for (const j of tractionJobs) jobRoutes.add("/traction " + j);
const SPECIAL = new Set(["ask", "none"]);

// Every route is something AtlasSkills ships: a skill, one of its jobs, a library command, a library ID or a recipe.
// "/motion fix" is the shipped /motion skill; a command from any other plugin does not resolve.
const resolves = (r) =>
  SPECIAL.has(r) || ids.has(r) || shipped.has(r) || keenJob(r) || jobRoutes.has(r) || (commands.has(r) && shipped.has(r.split(" ")[0])) || (r.startsWith("recipe:") && recipes.has(r.slice(7)));

const ROUTERS = ["/keen", "/engineer", "/database", "/experience", "none"];
const KINDS = ["clear", "ambiguous", "negative", "handoff"];
const seen = new Set();
for (const c of cases) {
  const at = c.id || JSON.stringify(c).slice(0, 40);
  if (!/^[A-Z]{2}\d{2}$/.test(c.id || "")) fail(`${at}: id must be two letters and two digits`);
  if (seen.has(c.id)) fail(`${at}: duplicate id`);
  seen.add(c.id);
  if (!["stable", "heldout"].includes(c.set)) fail(`${at}: set must be stable or heldout`);
  if (!ROUTERS.includes(c.router)) fail(`${at}: unknown router ${c.router}`);
  if (!KINDS.includes(c.kind)) fail(`${at}: unknown kind ${c.kind}`);
  if (c.source !== undefined && c.source !== "observed") fail(`${at}: source, when present, must be "observed"`);
  if (!c.request || !c.context) fail(`${at}: needs a request and a context line`);
  if (c.router.startsWith("/") && !c.request.startsWith(c.router + " ")) fail(`${at}: an explicit router case must start with "${c.router} "`);
  if (c.router === "none" && /^\/(keen|engineer|database|experience)\b/.test(c.request)) fail(`${at}: a negative case must not type a router`);
  if (!Array.isArray(c.expect) || !c.expect.length) fail(`${at}: expect must list at least one acceptable route`);
  if (c.without !== undefined) fail(`${at}: "without" is gone: nothing a case names needs another plugin`);
  for (const k of ["expect", "disallowed"]) {
    for (const r of c[k] || []) if (!resolves(r)) fail(`${at}: ${k} route ${r} is not a shipped skill, library command, library ID or recipe`);
  }
  const both = (c.expect || []).filter((r) => (c.disallowed || []).includes(r));
  if (both.length) fail(`${at}: ${both.join(", ")} is both expected and disallowed`);
  // Every command waits to be typed.
  if (c.kind === "negative") {
    for (const r of c.disallowed || []) {
      const name = r.slice(1);
      if (!shipped.has("/" + name)) continue;
      const base = "plugin";
      const skill = read(`${base}/skills/${name}/SKILL.md`);
      if (!/^disable-model-invocation: true$/m.test(skill)) fail(`${at}: ${r} can start on its own (no disable-model-invocation)`);
      if (!/allow_implicit_invocation: false/.test(read(`${base}/skills/${name}/agents/openai.yaml`)))
        fail(`${at}: ${r} must stay typed-only in Codex (agents/openai.yaml)`);
    }
  }
}

const count = (f) => cases.filter(f).length;
if (cases.length < 40) fail(`Only ${cases.length} cases; the set needs at least 40`);
if (count((c) => c.set === "heldout") < 8) fail("The held-out set needs at least 8 cases");
for (const k of KINDS) if (count((c) => c.kind === k) < 2) fail(`Needs at least two ${k} cases`);
for (const r of ROUTERS) if (!count((c) => c.router === r)) fail(`No cases for ${r}`);

if (errors.length) {
  for (const e of errors) console.error("- " + e);
  process.exit(1);
}
console.log(`Routing cases OK: ${cases.length} cases (${count((c) => c.set === "stable")} stable, ${count((c) => c.set === "heldout")} held out).`);
