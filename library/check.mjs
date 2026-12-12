#!/usr/bin/env node
// Checks the prompt library's source before a build: IDs, links, the database section and the built files.
// Usage: node library/check.mjs [--overlay <private.json>]   Exits 1 and lists every problem it finds.
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { generatedOutputs, generateOutput } from "./build.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const lib = JSON.parse(fs.readFileSync(path.join(here, "library.json"), "utf8"));
const E = lib.entries;
const BY = new Map(E.map((e) => [e.id, e]));
const problems = [];
const fail = (m) => problems.push(m);

// IDs are unique and every link points at a real entry.
const seen = new Set();
for (const e of E) { if (seen.has(e.id)) fail(`Duplicate ID ${e.id}`); seen.add(e.id); }
for (const e of E) for (const r of e.rel || []) if (!BY.has(r)) fail(`${e.id} links to missing ${r}`);
for (const [txt, ids] of [...lib.symptoms, ...(lib.dbSymptoms || [])]) for (const id of ids) if (!BY.has(id)) fail(`Symptom "${txt}" names missing ${id}`);

// The page's structure: areas list each entry at most once, the front door points at real things,
// and Keen's groups exist in Keen's own job list.
const keenSkill = fs.readFileSync(path.join(here, "../plugin/skills/keen/SKILL.md"), "utf8");
const keenJobs = new Set([...keenSkill.matchAll(/^\| `([a-z]+)` \|/gm)].map((m) => "K:" + m[1]));
const keenGroups = new Set([...keenSkill.matchAll(/^\*\*(.+)\*\*$/gm)].map((m) => "K:" + m[1]));
const known = (id) => BY.has(id) || keenJobs.has(id) || (lib.v3?.recipes || []).some((r) => r.id === id);
const inArea = new Map();
for (const a of lib.areas || []) {
  if (!a.key || !a.title || !a.blurb || !a.groups?.length) fail(`Area "${a.title || a.key}" needs a key, title, blurb and groups`);
  for (const [title, ref] of a.groups) {
    if (typeof ref === "string") { if (!keenGroups.has(ref)) fail(`Area "${a.title}" group "${title}" names Keen group ${ref}, which Keen's SKILL.md does not have`); continue; }
    for (const id of ref) {
      if (!BY.has(id)) fail(`Area "${a.title}" names missing ${id}`);
      if (inArea.has(id)) fail(`${id} is in two areas: "${inArea.get(id)}" and "${a.title}"`);
      inArea.set(id, a.title);
    }
  }
}
for (const [txt, ids] of lib.front || []) {
  if (ids.length > 3) fail(`Front door "${txt}" lists ${ids.length} entries; three at most`);
  for (const id of ids) if (!known(id)) fail(`Front door "${txt}" names missing ${id}`);
}
// Engineer and Method take a job after the command too. Engineer names its jobs in its Settings paragraph;
// Method lists them in its job table, and its pressure job takes "record".
const engineerSkill = fs.readFileSync(path.join(here, "../plugin/skills/engineer/SKILL.md"), "utf8");
const engineerJobs = [...(/name a job after the command \(([^)]*)\)/.exec(engineerSkill)?.[1] || "").matchAll(/`([a-z-]+)`/g)].map((m) => "/engineer " + m[1]);
if (!engineerJobs.length) fail("No jobs found in Engineer's SKILL.md");
const methodSkill = fs.readFileSync(path.join(here, "../plugin/skills/method/SKILL.md"), "utf8");
const methodJobs = [...methodSkill.matchAll(/^\| `([a-z]+)` \|/gm)].map((m) => "/method " + m[1]);
if (!methodJobs.length) fail("No jobs found in Method's SKILL.md");
if (methodJobs.includes("/method pressure") && methodSkill.includes("`/method pressure record`")) methodJobs.push("/method pressure record");
// Traction names its jobs in its argument hint: [diagnose|activation|...].
const tractionJobs = (/argument-hint: "\[([a-z|]+)\]/.exec(fs.readFileSync(path.join(here, "../plugin/skills/traction/SKILL.md"), "utf8"))?.[1] || "").split("|").filter(Boolean).map((j) => "/traction " + j);
if (!tractionJobs.length) fail("No jobs found in Traction's SKILL.md");
const knownCmds = new Set([...E.map((e) => e.cmd).filter(Boolean), ...[...keenJobs].map((k) => "/keen " + k.slice(2)), "/keen", ...engineerJobs, ...methodJobs, ...tractionJobs]);
// Every command in the library is one AtlasSkills ships: a skill in plugin/skills.
const shipped = new Set(fs.readdirSync(path.join(here, "../plugin/skills")).filter((s) => fs.existsSync(path.join(here, "../plugin/skills", s, "SKILL.md"))));
for (const e of E) if (e.sec === "ecmd" || e.sec === "dcmd") {
  const word = String(e.cmd || "").split(/\s/)[0];
  if (!word.startsWith("/") || !shipped.has(word.slice(1))) fail(`${e.id} is a command (${e.cmd}) that AtlasSkills does not ship`);
  if (!inArea.has(e.id) && !lib.notShown?.[e.id]) fail(`${e.id} (${e.cmd}) is in no area`);
}
for (const e of E) for (const k of e.kit || []) if (!shipped.has(String(k).split(/\s/)[0].slice(1))) fail(`${e.id} names ${k}, which AtlasSkills does not ship`);
// A hidden entry points at what replaces it on the page: another entry or one of the page's recipes.
const pageRecipes = new Set((lib.v3?.recipes || []).map((r) => r.id));
for (const [id, same] of Object.entries(lib.notShown || {})) if (!BY.has(id) || !(BY.has(same) || pageRecipes.has(same))) fail(`notShown ${id} -> ${same} names a missing entry`);
// The page's categories, skill groups and recipes name real things, each prompt in one category.
const V3 = lib.v3;
if (V3) {
  const inCat = new Map();
  for (const c of V3.promptCats) for (const id of c.ids) { if (!BY.has(id)) fail(`Prompt category "${c.title}" names missing ${id}`); if (inCat.has(id)) fail(`${id} is in two prompt categories`); inCat.set(id, c.title); }
  for (const g of V3.skillGroups) for (const id of g.ids) if (!BY.has(id)) fail(`Skill group "${g.title}" names missing ${id}`);
  for (const g of V3.recipeGroups) for (const id of g.ids) if (!pageRecipes.has(id) && !BY.has(id)) fail(`Recipe group "${g.title}" names missing ${id}`);
  for (const r of V3.recipes) for (const [ref] of r.steps) if (/^[A-Z]+\d+$/.test(ref) && !BY.has(ref)) fail(`Recipe "${r.t}" names missing step ${ref}`); else if (ref.startsWith("K:") && !keenJobs.has(ref)) fail(`Recipe "${r.t}" names Keen job ${ref}, which Keen does not have`);
  for (const id of Object.keys(V3.when)) if (!BY.has(id) && !pageRecipes.has(id)) fail(`A "Use it when" line names missing ${id}`);
}
for (const id of Object.keys(lib.tried || {})) if (!known(id)) fail(`tried names missing ${id}`);

// Shelves: the one way the website sorts the library. Every card it lists (each shown entry that is not a command,
// each page recipe) and every skill sits on one shelf and sub-shelf ("design/fix"), and its card text has a fixed
// shape: a title of at most 10 words, a summary of 12 to 20 words and a "use it when" of 8 to 18 words.
const words = (s) => String(s || "").trim().split(/\s+/).filter(Boolean).length;
const subs = new Set((lib.shelves || []).flatMap((s) => (s.subs || []).map((x) => `${s.key}/${x.key}`)));
if (!subs.size) fail("library.json needs shelves, each with sub-shelves");
for (const s of lib.shelves || []) if (!s.key || !s.title || !s.ask || !(s.subs || []).length) fail(`Shelf "${s.title || s.key}" needs a key, title, ask and sub-shelves`);
const cardText = (what, t, line, when) => {
  if (words(t) < 1 || words(t) > 10) fail(`${what} title "${t}" has ${words(t)} words; 1 to 10`);
  if (words(line) < 12 || words(line) > 20) fail(`${what} summary has ${words(line)} words; 12 to 20`);
  if (words(when) < 8 || words(when) > 18) fail(`${what} "use it when" has ${words(when)} words; 8 to 18`);
};
const isCommand = (e) => e.sec === "ecmd" || e.sec === "dcmd";
for (const e of [...E.filter((x) => !isCommand(x) && !lib.notShown?.[x.id]), ...(V3?.recipes || [])]) {
  if (!subs.has(e.shelf)) fail(`${e.id} needs a shelf from the shelves list, such as "design/fix" (has ${e.shelf || "none"})`);
  cardText(e.id, e.t, e.line, V3?.when?.[e.id] || e.when);
}
for (const name of shipped) {
  const s = lib.skills?.[name];
  if (!s) { fail(`Skill ${name} needs an entry in library.json skills (title, shelf, line, when)`); continue; }
  if (!subs.has(s.shelf)) fail(`Skill ${name} needs a shelf from the shelves list (has ${s.shelf || "none"})`);
  cardText(`Skill ${name}`, s.title, s.line, s.when);
}
for (const name of Object.keys(lib.skills || {})) if (!shipped.has(name)) fail(`library.json skills names ${name}, which plugin/skills does not have`);
const shelfKeys = new Set((lib.shelves || []).map((s) => s.key));
for (const [txt] of [...lib.symptoms, ...(lib.dbSymptoms || [])]) if (!shelfKeys.has(lib.fixShelf?.[txt])) fail(`Problem "${txt}" needs a shelf in fixShelf`);

// Database prompts must be complete and safe to run; their number is not fixed.
const db = E.filter((e) => e.sec === "db");
const pg = db.filter((e) => !e.flow).map((e) => e.id);
if (pg[0] !== "PG00") fail("PG00 must come first in the database section");
for (const e of db.filter((x) => !x.flow)) {
  for (const k of ["t", "p", "why", "ev", "skip", "avoid", "tools", "plat", "tags", "mode"]) if (!e[k]) fail(`${e.id} is missing ${k}`);
  if (e.mode !== "read") fail(`${e.id} should default to read-only`);
  for (const k of e.refs || []) if (!lib.dbTools?.[k]) fail(`${e.id} names unknown tool ${k}`);
}
for (const e of db.filter((x) => x.flow)) {
  for (const [label, ids] of e.flow) for (const id of ids) if (!BY.has(id)) fail(`${e.id} step "${label}" names missing ${id}`);
  for (const [, ids] of e.flow) for (const id of ids) if (!e.p.includes(BY.get(id)?.p || "\u0000")) fail(`${e.id} copy text leaves out the full prompt for ${id}`);
}
// Links the database brief asks to work both ways.
const both = { PG01: ["D02"], PG03: ["D05"], PG04: ["D03"], PG05: ["A04", "R05"], PG06: ["P04"], PG08: ["R01"], PG10: ["A03"], PG13: ["P03"], PG15: ["I02"], PG16: ["M05", "M07"], PG17: ["G02"] };
for (const [a, list] of Object.entries(both)) for (const b of list) {
  if (!(BY.get(a)?.rel || []).includes(b)) fail(`${a} should link to ${b}`);
  if (!(BY.get(b)?.rel || []).includes(a)) fail(`${b} should link back to ${a}`);
}
// Every entry says whether it changes code: investigations and database prompts with mode,
// everything else with dmode from a fixed list, so cards and filters can answer "Changes code?".
const MODES = ["read", "repro", "change"];
const DMODES = ["Changes code", "Report only", "Advice", "Asks before changing", "Writes notes only", "Depends on the task"];
for (const e of E) {
  if (e.mode ? !MODES.includes(e.mode) : !DMODES.includes(e.dmode)) fail(`${e.id} needs mode (${MODES.join("/")}) or dmode (${DMODES.join(" / ")})`);
}
// Every surface adds the mode, evidence, stop and avoid lines from the fields; a prompt must not carry its own copy.
const RULES = [...Object.values(lib.composer.mode).map(([, text]) => text), "Bring back: ", "say so and stop instead:", "\n\nAvoid: "];
for (const e of E) if ((e.mode || e.flow) && RULES.some((r) => r && e.p?.includes(r))) fail(`${e.id} repeats a mode, evidence, stop or avoid line inside p: keep it in the entry's fields`);
// A removed entry's ID is never used again, and what it names as its successor is a real command or recipe.
for (const [id, slug, next] of lib.removed || []) {
  if (BY.has(id) || pageRecipes.has(id)) fail(`${id} was removed and its ID must not be reused`);
  if (!slug) fail(`Removed ${id} needs the slug its page had`);
  if (next && !knownCmds.has(next) && !pageRecipes.has(next)) fail(`Removed ${id} names ${next} as its successor, which is not a command or recipe in the library`);
}
// A recipe's steps are commands this library has: nothing a removed entry used to provide.
const first = (c) => String(c).split(/\s/)[0];
const CMDS = new Set([...E.map((e) => first(e.cmd || e.t)), "/keen"]);
for (const e of E.filter((x) => x.sec === "recipe")) for (const [cmd] of e.steps) if (!CMDS.has(first(cmd))) fail(`Recipe ${e.id} runs ${cmd}, which is not a command in the library`);

// Portable entries must not carry one person's setup.
for (const e of E) {
  const text = JSON.stringify(e);
  if (/this Mac|on my Mac|austinwhitley|claude\.ai\/artifact/i.test(text)) fail(`${e.id} carries personal setup: move it to the private overlay`);
}

// The same registry drives rebuilds and verification. The default check never writes tracked files.
const tmp = fs.mkdtempSync(path.join(fs.realpathSync(process.env.TMPDIR || process.env.TEMP || "/tmp"), "plcheck-"));
const root = path.dirname(here);
// Git may check out these text exports as CRLF on Windows. Compare the content as stored in Git.
const checkoutBytes = (file) => Buffer.from(fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n"));
try {
  for (const output of generatedOutputs) {
    let freshDir;
    try { freshDir = generateOutput(output, tmp); }
    catch (err) { fail(err.message); continue; }
    for (const file of output.files) {
      const fresh = path.join(freshDir, file);
      const rel = path.join(output.dir, file);
      const have = path.join(root, rel);
      if (!fs.existsSync(have)) fail(`${rel} is missing: run node library/build.mjs --all`);
      else if (!fs.existsSync(fresh)) fail(`${rel} was not generated: run node library/build.mjs --all`);
      else if (!fs.readFileSync(fresh).equals(checkoutBytes(have))) fail(`${rel} is out of date: run node library/build.mjs --all`);
    }
  }
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}

// An overlay, if given, must still apply cleanly.
const i = process.argv.indexOf("--overlay");
if (i > 0) {
  const ovOut = fs.mkdtempSync(path.join(fs.realpathSync(process.env.TMPDIR || process.env.TEMP || "/tmp"), "plcheck-ov-"));
  try { execFileSync(process.execPath, [path.join(here, "build.mjs"), "--overlay", process.argv[i + 1], "--out", ovOut], { stdio: "pipe" }); }
  catch (err) { fail("Overlay does not apply: " + String(err.stderr || err.message).split("\n").find((l) => l.includes("Error"))); }
  fs.rmSync(ovOut, { recursive: true, force: true });
}

if (problems.length) { console.error(problems.map((p) => "- " + p).join("\n")); process.exit(1); }
console.log(`Library OK: ${E.length} entries, ${pg.length} database prompts, ${db.length - pg.length} database workflows.`);
