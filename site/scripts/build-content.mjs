#!/usr/bin/env node
// Reads library/library.json and the plugin's skill folders, and writes site/content/generated.json:
// every prompt, skill, area and fix page the site renders, and the redirects for pages that are gone.
// Runs before `next dev` and `next build`. The output is not committed.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { marked } from "marked";
import YAML from "yaml";
import { GROUPS, FORMER_KITS, FORMER_SKILLS } from "./catalog.mjs";
import { makeCopy } from "../../library/copy.mjs";
import { safeHref } from "./safe-href.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "../..");
const out = path.resolve(here, "../content/generated.json");
// Raw HTML in a SKILL.md is shown as text, never rendered, and links keep only http(s), mailto and relative targets.
const escHtml = (t) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
marked.use({
  renderer: {
    html({ text }) { return escHtml(text); },
    link({ href, title, tokens }) {
      const label = this.parser.parseInline(tokens);
      const safe = safeHref(href);
      if (!safe) return label;
      return `<a href="${escHtml(safe)}"${title ? ` title="${escHtml(title)}"` : ""} rel="nofollow noopener">${label}</a>`;
    },
    image({ href, text }) { return /^https:/i.test(href) ? `<img src="${escHtml(href)}" alt="${escHtml(text)}" loading="lazy">` : escHtml(text); },
  },
});
const read = (p) => fs.readFileSync(path.join(root, p), "utf8");

export const slugify = (s) =>
  s.toLowerCase().replace(/&/g, " and ").replace(/['’]/g, "").replace(/<[^>]*>/g, " ")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80).replace(/-+$/, "");

const lib = JSON.parse(read("library/library.json"));
// What every Copy gives (pages, cards, palette, Markdown twins, llms-full.txt and the MCP server): the portable
// library's own composer, so a prompt carries the same permissions wherever it is copied from.
const copy = makeCopy(lib);

// Sections, in the order the hub shows them. Wording matches the prompt library page.
const V3 = lib.v3;
const SECTIONS = [
  ["work", "Ways of working", "Add one to the end of any request. They change how the agent works, not what it works on."],
  ["inv", "Investigations", "Paste one to ask a careful question about your project. Each reports first and changes nothing."],
  ["plan", "Recipes", "A bigger job as prompts and commands in order. Some copy as one prompt for a single chat; the rest run one step per message."],
  ["ecmd", "Commands", "What you type once AtlasSkills is installed, grouped by what each is for. Every command runs only when you type it."],
  ["recipe", "More design recipes", "Shorter sequences of AtlasSkills design and motion commands, one outcome each."],
];

// ---- The plugin and its skills ----
const PLUGIN_DIR = "plugin";
const manifest = JSON.parse(read(path.join(PLUGIN_DIR, ".claude-plugin", "plugin.json")));
const plugin = { name: manifest.name, version: manifest.version, description: manifest.description, readmePath: `${PLUGIN_DIR}/README.md` };

function frontmatter(text) {
  const m = text.match(/^---\n([\s\S]*?)\n---\n?/);
  if (!m) return [{}, text];
  return [YAML.parse(m[1]) || {}, text.slice(m[0].length)];
}

const skillRoot = path.join(PLUGIN_DIR, "skills");
const shipped = fs.readdirSync(path.join(root, skillRoot)).filter((n) => fs.existsSync(path.join(root, skillRoot, n, "SKILL.md")));
// Every skill sits in exactly one group (scripts/catalog.mjs), and the site lists skills in that order.
const groupOf = {};
for (const g of GROUPS) for (const name of g.skills) {
  if (!shipped.includes(name)) throw new Error(`catalog.mjs lists ${name} under ${g.title}, which plugin/skills does not have`);
  if (groupOf[name]) throw new Error(`catalog.mjs lists ${name} under two groups`);
  groupOf[name] = g.id;
}
for (const name of shipped) if (!groupOf[name]) throw new Error(`Skill ${name} has no group in site/scripts/catalog.mjs`);
const skills = GROUPS.flatMap((g) => g.skills).map((name) => {
  const dir = path.join(skillRoot, name);
  const [fm, body] = frontmatter(read(path.join(dir, "SKILL.md")));
  return {
    name,
    group: groupOf[name],
    description: String(fm.description || "").replace(/\s+/g, " ").trim(),
    typedOnly: fm["disable-model-invocation"] === true || fm["disable-model-invocation"] === "true",
    bodyMd: body.trim(),
    bodyHtml: marked.parse(body.trim(), { gfm: true }),
    files: fs.readdirSync(path.join(root, dir)).filter((f) => f !== "SKILL.md").sort(),
    sourcePath: dir.split(path.sep).join("/"),
  };
});
const groups = GROUPS.map(({ id, title, line, skills: names }) => ({ id, title, line, skills: names }));
const skillNames = new Set(skills.map((s) => s.name));

// ---- Prompts (every library entry gets a page) ----
// The page's recipes (v3.recipes) become entries too. Entries the library hides behind a replacement
// keep their page, marked replaced, and leave the lists, search and sitemap.
const HIDDEN = lib.notShown || {};
const WHEN = V3.when || {};
const entries = [...lib.entries, ...V3.recipes.map((r) => ({ ...r, sec: "plan", group: "Recipes", dmode: "Depends on the task" }))];
const used = new Set();
const prompts = entries.map((e) => {
  let slug = slugify(e.t);
  if (!slug || used.has(slug)) slug = slugify(`${e.t} ${e.id}`);
  used.add(slug);
  const out = { ...e, slug, payload: copy.text(e) };
  if (WHEN[e.id] || e.when) out.when = WHEN[e.id] || e.when;
  return out;
});
const byId = Object.fromEntries(prompts.map((p) => [p.id, p]));
const slugById = Object.fromEntries(prompts.map((p) => [p.id, p.slug]));
const areas = [];
const areaOf = {};
function addArea(title, sec, blurb, ids) {
  let slug = slugify(title);
  if (used.has(slug)) slug = `${slug}-${sec === "ecmd" ? "commands" : sec === "plan" ? "recipes" : "prompts"}`;
  if (used.has(slug)) throw new Error(`No free slug for area ${title}`);
  used.add(slug);
  const a = { slug, title, sec, blurb: blurb || null, prompts: [] };
  for (const id of ids) {
    const p = byId[id];
    if (!p) throw new Error(`Area ${title} names missing ${id}`);
    if (areaOf[id]) throw new Error(`${id} is in two areas: ${areaOf[id].title} and ${title}`);
    areaOf[id] = a;
    if (!HIDDEN[id]) a.prompts.push(p.slug);
  }
  areas.push(a);
}
for (const c of V3.promptCats) addArea(c.title, c.kind === "work" ? "work" : "inv", c.blurb, c.ids);
for (const g of V3.recipeGroups) addArea(g.title, "plan", g.blurb, g.ids);
// Commands sit in the same groups as the skills they start: a command entry's group is a group's title.
const isCmd = (e) => e.sec === "ecmd" || e.sec === "dcmd";
for (const e of lib.entries.filter(isCmd)) {
  if (!GROUPS.some((g) => g.title === e.group)) throw new Error(`Command ${e.id} (${e.t}) is in group "${e.group}", which site/scripts/catalog.mjs does not have`);
  const word = String(e.cmd || "").split(/\s/)[0].slice(1);
  if (!shipped.includes(word)) throw new Error(`Command ${e.id} (${e.cmd}) is not a skill AtlasSkills ships`);
}
for (const g of GROUPS) {
  const ids = lib.entries.filter((e) => isCmd(e) && e.group === g.title).map((e) => e.id);
  if (ids.length) addArea(g.title, "ecmd", g.line, ids);
}
for (const g of [...new Set(lib.entries.filter((e) => e.sec === "recipe").map((e) => e.group))]) addArea(g, "recipe", lib.areaBlurb[g], lib.entries.filter((e) => e.sec === "recipe" && e.group === g).map((e) => e.id));
// Each area belongs to one problem family (library.json v3.families); the Prompts page is built around them.
const families = (V3.families || []).map(({ key, title, ask, areas: slugs }) => ({ key, title, ask, areas: slugs }));
for (const f of families) for (const slug of f.areas) {
  const a = areas.find((x) => x.slug === slug);
  if (!a) throw new Error(`Family ${f.key} names missing area ${slug}`);
  if (a.family) throw new Error(`Area ${slug} is in two families: ${a.family} and ${f.key}`);
  a.family = f.key;
}
for (const a of areas) if (!a.family) throw new Error(`Area ${a.slug} has no family: add it to v3.families in library.json`);
// Hidden entries sit under what replaces them; anything still without an area is a mistake.
for (const p of prompts) {
  if (HIDDEN[p.id]) {
    const to = byId[HIDDEN[p.id]];
    p.replacedBy = to.slug;
    areaOf[p.id] = areaOf[p.id] || areaOf[to.id];
  }
  if (!areaOf[p.id]) throw new Error(`${p.id} (${p.t}) has no area: add it to a category in library.json v3`);
  p.area = areaOf[p.id].slug;
  p.family = areaOf[p.id].family;
}
const cmdSkill = (c) => { const w = c.replace(/^\//, "").split(/[\s:]/)[0]; return skillNames.has(w) ? w : null; };
const keenCmd = (ref) => (ref.startsWith("K:") ? "/keen " + ref.slice(2) : null);
for (const p of prompts) {
  p.related = (p.rel || []).filter((id) => slugById[id] && !HIDDEN[id]).map((id) => slugById[id]);
  const cmds = [...(p.kit || []), p.cmd, ...(p.sec === "plan" ? p.steps.map(([r]) => keenCmd(r) || byId[r]?.cmd) : [])].filter(Boolean);
  p.skills = [...new Set(cmds.map(cmdSkill).filter(Boolean))];
}
// A page recipe's steps: each names a prompt (linked), a command, or plain words.
for (const p of prompts.filter((x) => x.sec === "plan")) {
  p.planSteps = p.steps.map(([ref, note]) => {
    const e = byId[ref];
    if (e && !HIDDEN[ref]) return { label: e.cmd && (e.sec === "ecmd" || e.sec === "dcmd") ? e.cmd : e.t, note, slug: e.slug, kind: e.sec === "ecmd" || e.sec === "dcmd" ? "command" : "prompt" };
    if (keenCmd(ref)) return { label: keenCmd(ref), note, slug: null, kind: "command" };
    return { label: ref, note, slug: null, kind: ref.startsWith("/") ? "command" : "step" };
  });
  p.split = copy.split(p);
  // Each step's own Copy: a command as typed, a prompt with all its rules.
  p.planSteps.forEach((s, i) => { s.copy = copy.step(p.steps[i][0]); });
  // One chat: the recipe's own text, or each step's full prompt in order (its payload). Step by step: the first step.
  p.p = p.payload;
  delete p.steps; delete p.copy;
}

// Old area pages (one per library group) redirect to the category holding most of their entries.
const oldAreaRedirects = [];
for (const sec of ["inv", "db", "think"]) for (const g of new Set(lib.entries.filter((e) => e.sec === sec).map((e) => e.group))) {
  const tally = {};
  for (const e of lib.entries.filter((x) => x.sec === sec && x.group === g)) { const a = areaOf[e.id]; if (a) tally[a.slug] = (tally[a.slug] || 0) + 1; }
  const best = Object.entries(tally).sort((x, y) => y[1] - x[1])[0];
  for (const slug of [slugify(g), `${slugify(g)}-prompts`]) if (best && !used.has(slug) && !oldAreaRedirects.some((r) => r.from === slug)) oldAreaRedirects.push({ from: slug, to: best[0] });
}

// ---- Fix pages (symptoms) ----
const fixes = [];
for (const [list, scope] of [[lib.symptoms, "code"], [lib.dbSymptoms, "database"]]) {
  for (const [title, ids] of list) {
    let slug = slugify(title);
    if (fixes.some((f) => f.slug === slug)) slug = slugify(`${title} ${scope}`);
    fixes.push({ slug, title, scope, prompts: ids.map((id) => (HIDDEN[id] ? HIDDEN[id] : id)).filter((id, i, a) => slugById[id] && a.indexOf(id) === i).map((id) => slugById[id]) });
  }
}

for (const s of skills) s.prompts = prompts.filter((p) => p.skills.includes(s.name)).map((p) => p.slug);

// ---- Addresses that no longer have a page ----
// Each goes to the closest thing that does. `from` and `to` are paths; next.config.ts turns them into permanent redirects.
const redirects = [];
const seenFrom = new Set();
const redirect = (from, to) => { if (from !== to && !seenFrom.has(from)) { seenFrom.add(from); redirects.push({ from, to }); } };
// Where a removed entry's successor lives: the entry or recipe with that command, else the skill that runs it.
const successorPath = (next) => {
  if (!next) return null;
  const e = prompts.find((p) => !p.replacedBy && (p.id === next || p.cmd === next));
  if (e) return `/prompts/${e.slug}`;
  const sk = cmdSkill(next);
  return sk ? `/skills/${sk}` : null;
};
// A renamed command keeps its entry; the slugs it used to have (library.json `was`) lead to it.
for (const p of prompts) for (const old of p.was || []) if (!used.has(old)) redirect(`/prompts/${old}`, `/prompts/${p.slug}`);
// Removed entries, by old slug and by ID, lead to their successor, or to the commands index when there is none.
for (const [id, slug, next] of lib.removed || []) {
  const to = successorPath(next) || "/prompts#ecmd";
  for (const s of [slug, id]) if (!used.has(s)) redirect(`/prompts/${s}`, to);
}
// Area pages the library used to have: the old prompt groups, then the old command groups (by author, then by job).
for (const { from, to } of oldAreaRedirects) redirect(`/prompts/${from}`, `/prompts/${to}`);
const FORMER_AREAS = ["Routers and working-style", "Wondelai UX design", "Palette builder", "Color skills", "UX writing", "Marketing copy", "SwiftUI Pro", "Hallmark",
  "Emil Kowalski skills", "Stop Slop", "Impeccable", "Setup and working-style", "Built into Claude", "Studio", "Interface Design", "Motion kit", "Web Design Guidelines",
  "Anthropic example-skills", "Fix writing", "Humanizer", "Vale", "Sepia", "slop-guard", "Engineering kit", "Trail of Bits", "Experience architecture", "Other commands that help",
  "Growth and onboarding", "Native apps", "Libraries, art and media", "Start here", "Plan and build screens", "Review and test", "Polish and refine", "Type, colour and layout",
  "Motion", "Words in the product", "Art and media"];
for (const t of FORMER_AREAS) for (const s of [slugify(t), `${slugify(t)}-commands`]) if (!used.has(s)) redirect(`/prompts/${s}`, "/prompts#ecmd");
// The five kits became one plugin: each kit's page leads to its commands on /skills.
redirect("/kits", "/skills");
redirect("/kits.md", "/skills.md");
for (const [kit, group] of Object.entries(FORMER_KITS)) {
  if (!GROUPS.some((g) => g.id === group)) throw new Error(`catalog.mjs sends ${kit} to group ${group}, which does not exist`);
  redirect(`/kits/${kit}`, `/skills#${group}`);
  redirect(`/kits/${kit}.md`, "/skills.md");
}
// Skills that are gone lead to the command that now does the job.
for (const [old, to] of Object.entries(FORMER_SKILLS)) {
  if (shipped.includes(old)) throw new Error(`catalog.mjs redirects /skills/${old}, which is a skill AtlasSkills ships`);
  if (!to.startsWith("/") && !shipped.includes(to)) throw new Error(`catalog.mjs sends /skills/${old} to ${to}, which is not a skill`);
  redirect(`/skills/${old}`, to.startsWith("/") ? to : `/skills/${to}`);
  redirect(`/skills/${old}.md`, to.startsWith("/") ? `${to}.md` : `/skills/${to}.md`);
}
const listed = prompts.filter((p) => !p.replacedBy);

const content = {
  redirects,
  sections: SECTIONS.map(([id, title, blurb]) => ({ id, title, blurb })),
  areas,
  families,
  prompts,
  plugin,
  groups,
  skills,
  fixes,
  counts: { prompts: listed.length, skills: skills.length },
};

// Every URL segment under /prompts must be unique across prompts and areas.
const seen = new Set();
for (const s of [...areas.map((a) => a.slug), ...prompts.map((p) => p.slug)]) {
  if (seen.has(s)) throw new Error(`Two pages want /prompts/${s}`);
  seen.add(s);
}

fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, JSON.stringify(content));
console.log(`content: ${listed.length} listed prompts (${prompts.length} pages), ${areas.length} areas, ${skills.length} skills in ${groups.length} groups, ${redirects.length} redirects, ${fixes.length} fix pages, ${(fs.statSync(out).size / 1024).toFixed(0)} KB`);
