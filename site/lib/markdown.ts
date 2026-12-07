// Plain markdown for every page: the .md twins, llms.txt, llms-full.txt and the MCP server all use these.
import { SITE, AGENTS } from "./site";
export { installMd } from "./site";
import {
  type Prompt, type Skill, type Fix, type Area,
  listed, skills, groups, plugin, fixes, areas, sections, counts, getPrompt, getSkill, getArea, getGroup,
  copyText, kindLabel, whatOf, whenOf, skillInstall, MODES, TOPO,
} from "./content";
import { describe, skillLead } from "./search";

const u = (p: string) => `${SITE.url}${p}`;
const fence = (t: string) => "```text\n" + t + "\n```";
const promptLink = (slug: string) => { const p = getPrompt(slug); return p ? `- [${p.t}](${u(`/prompts/${slug}`)})${whatOf(p) ? `: ${whatOf(p)}` : ""}` : ""; };
const skillLink = (name: string) => { const s = getSkill(name); return s ? `- [${s.name}](${u(`/skills/${name}`)}): ${skillLead(s)}` : ""; };

export function promptMd(p: Prompt) {
  const area = getArea(p.area)!;
  const out = [`# ${p.t}`, "", `${kindLabel(p)} · ${area.title} · ${p.id}`, ""];
  if (whatOf(p)) out.push(whatOf(p), "");
  if (whenOf(p)) out.push(`**Use it when:** ${whenOf(p)}`, "");
  if (p.replacedBy) out.push(`Replaced in the library by [${getPrompt(p.replacedBy)?.t}](${u(`/prompts/${p.replacedBy}`)}).`, "");
  if (p.steps) out.push("## Steps", "", p.steps.map(([c, d], i) => `${i + 1}. \`${c}\`: ${d}`).join("\n"), "");
  if (p.planSteps) {
    out.push("## Steps", "", ...(p.split ? ["Run one step per message.", ""] : []), p.planSteps.map((s, i) => `${i + 1}. ${s.slug ? `[${s.label}](${u(`/prompts/${s.slug}`)})` : s.kind === "command" ? `\`${s.label}\`` : s.label}: ${s.note}`).join("\n"), "");
    if (p.split) for (const [i, s] of p.planSteps.entries()) if (s.copy && s.kind === "prompt") out.push(`### Step ${i + 1}: ${s.label}`, "", fence(s.copy), "");
  }
  if (!p.split) out.push(`## ${p.steps || p.planSteps ? "As one prompt" : p.sec === "ecmd" ? "Command" : "Prompt"}`, "", fence(copyText(p)), "");
  const facts: [string, string | undefined][] = [
    ["What it returns", p.ev], ["Skip it when", p.skip || p.skipw], ["Avoid", p.avoid], ["Tools", p.tools], ["Works on", p.plat],
    ["Watch for", p.blind], ["Best for", p.best], ["Changes", p.mode ? (p.iso ? "Tests on a separate copy" : MODES[p.mode]) : undefined],
    ["Sessions", p.top ? TOPO[p.top] : undefined], ["Notes", p.note],
  ];
  for (const [k, v] of facts) if (v) out.push(`**${k}:** ${v}`, "");
  if (p.src) out.push(`**Original post:** ${p.src}`, "");
  if (p.skills.length) out.push("## Skills", "", ...p.skills.map(skillLink), "");
  if (p.related.length) out.push("## Related", "", ...p.related.map(promptLink), "");
  out.push(`Source: ${u(`/prompts/${p.slug}`)}`);
  return out.join("\n");
}

export function skillMd(s: Skill, full = true) {
  const i = skillInstall(s);
  // The page's order: what it is for, the rest of the description, then the trigger rules, so every sentence is here.
  const { more, agent } = describe(s.description);
  const out = [`# ${s.name}`, "", skillLead(s), ""];
  if (more) out.push(more, "");
  if (agent) out.push(`**When an agent uses it:** ${agent}`, "");
  out.push(`Group: [${getGroup(s.group)!.title}](${u(`/skills#${s.group}`)}). Part of the ${plugin.name} plugin, written for AtlasSkills. License: MIT, © AtlasScope.`, "");
  out.push("## Install", "", `It comes with the plugin: ${u("/install")}. This skill by itself, for any agent that reads skill folders:`, "", "```sh", i, "```", "");
  if (full) out.push("## SKILL.md", "", s.bodyMd, "");
  if (s.files.length) out.push(`Other files in the skill folder: ${s.files.join(", ")}. Browse them at ${SITE.repo}/tree/main/${s.sourcePath}`, "");
  out.push(`Source: ${u(`/skills/${s.name}`)}`);
  return out.join("\n");
}

export function fixMd(f: Fix) {
  return [`# ${f.title}`, "", `Prompts to start with when ${f.scope === "database" ? "a PostgreSQL database" : "a codebase"} shows this problem.`, "", ...f.prompts.map(promptLink), "", `Source: ${u(`/fix/${f.slug}`)}`].join("\n");
}

export function areaMd(a: Area) {
  return [`# ${a.title}`, "", a.blurb || sections.find((s) => s.id === a.sec)!.blurb, "", ...a.prompts.map(promptLink), "", `Source: ${u(`/prompts/${a.slug}`)}`].join("\n");
}

export function promptsIndexMd() {
  const out = ["# Prompts", "", `${counts.prompts} prompts, commands and recipes for coding and design agents.`, ""];
  for (const s of sections) {
    out.push(`## ${s.title}`, "", s.blurb, "");
    for (const a of areas.filter((x) => x.sec === s.id)) out.push(`- [${a.title}](${u(`/prompts/${a.slug}`)}) (${a.prompts.length})`);
    out.push("");
  }
  return out.join("\n");
}
// One plugin, its commands under the group each belongs to.
export const skillsIndexMd = () => ["# Skills", "", `${counts.skills} skills in one plugin, ${plugin.name} ${plugin.version}, all written for AtlasSkills. Each runs when you type its command.`, "",
  ...groups.flatMap((g) => [`## ${g.title}`, "", g.line, "", ...g.skills.map(skillLink), ""])].join("\n");
export const fixIndexMd = () => ["# Fix a problem", "", "Pick the symptom that matches; each page lists the prompts to try first.", "", ...fixes.map((f) => `- [${f.title}](${u(`/fix/${f.slug}`)})`)].join("\n");

export function homeMd() {
  return [
    `# ${SITE.name} ${SITE.byline}`, "",
    `One plugin with ${counts.skills} skills, and ${counts.prompts} prompts, for AI coding agents. Every skill was written for AtlasSkills.`, "",
    "## Install", "", ...AGENTS.map((a) => `- ${a.label}: ${a.steps.map((c) => `\`${c}\``).join(", then ")}. ${a.check}${a.tested ? ` ${a.testedScope ?? "Tested"} with ${a.tested}.` : " Not tested since AtlasSkills became one plugin."}`), "",
    "## Sections", "", `- [Prompts](${u("/prompts")})`, `- [Skills](${u("/skills")})`, `- [Fix a problem](${u("/fix")})`, "",
    `MCP server: ${u("/mcp")}`,
  ].join("\n");
}

export function llmsTxt() {
  const top = listed.filter((p) => p.sec === "inv" || p.sec === "db").filter((p) => (p as { imp?: string }).imp === "H" || p.id === "PG00").slice(0, 40);
  return [
    `# ${SITE.name}`, "",
    `> One plugin with ${counts.skills} skills, and ${counts.prompts} prompts, for AI coding agents (Claude Code, Codex, Grok Build and any agent that reads Agent Skills). Every page is public and has a markdown twin at the same URL plus .md.`, "",
    `Install: \`${AGENTS[0].cmd}\`. Public read-only MCP server: ${u("/mcp")}. Everything in one file: ${u("/llms-full.txt")}.`, "",
    "## Fix a problem", "", ...fixes.map((f) => `- [${f.title}](${u(`/fix/${f.slug}.md`)})`), "",
    "## Prompt areas", "", ...areas.filter((a) => ["work", "inv", "plan"].includes(a.sec)).map((a) => `- [${a.title}](${u(`/prompts/${a.slug}.md`)}): ${a.prompts.length} prompts`), "",
    "## Key prompts", "", ...top.map((p) => `- [${p.t}](${u(`/prompts/${p.slug}.md`)}): ${whatOf(p)}`), "",
    "## Skills", "", ...groups.flatMap((g) => g.skills.map((n) => `- [${n}](${u(`/skills/${n}.md`)}): ${g.title}. ${skillLead(getSkill(n)!)}`)), "",
    "## Optional", "", `- [Source on GitHub](${SITE.repo})`, `- [Credits](${SITE.repo}/blob/main/CREDITS.md)`,
  ].join("\n");
}

export function llmsFullTxt() {
  return [homeMd(), ...fixes.map(fixMd), ...listed.map(promptMd), ...skills.map((s) => skillMd(s, true))].join("\n\n---\n\n");
}
