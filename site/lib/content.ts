import data from "@/content/generated.json";
import { makeSearch, whatOf } from "./search";

export type Prompt = {
  id: string; slug: string; sec: string; group: string; area: string; t: string; p?: string;
  why?: string; ev?: string; skip?: string; avoid?: string; tools?: string; plat?: string; blind?: string;
  aka?: string; src?: string; use?: string; cmd?: string; sub?: string; gnote?: string; best?: string; skipw?: string; note?: string;
  badge?: string; dmode?: string; mode?: string; top?: string; scope?: string; iso?: boolean;
  steps?: [string, string][]; flow?: [string, string, string][]; tags?: string;
  line?: string; when?: string; fresh?: boolean; family?: string; replacedBy?: string; split?: boolean;
  planSteps?: { label: string; note: string; slug: string | null; kind: "command" | "prompt" | "step"; copy: string | null }[];
  // What Copy gives, composed at content build time by library/copy.mjs (the portable library uses the same code).
  payload: string;
  related: string[]; skills: string[];
};
export type Skill = {
  name: string; group: string; description: string; typedOnly: boolean; bodyMd: string; bodyHtml: string;
  files: string[]; sourcePath: string; prompts: string[];
};
// The one plugin every skill ships in, and the groups the site lists its commands under (scripts/catalog.mjs).
export type Plugin = { name: string; version: string; description: string; readmePath: string };
export type Group = { id: string; title: string; line: string; skills: string[] };
export type Area = { slug: string; title: string; sec: string; blurb: string | null; prompts: string[]; family: string };
// The Prompts library's six ways in, by the problem a person has (library.json v3.families).
export type Family = { key: string; title: string; ask: string; areas: string[] };
export type Fix = { slug: string; title: string; scope: "code" | "database"; prompts: string[] };
export type Section = { id: string; title: string; blurb: string };

const C = data as unknown as {
  sections: Section[]; areas: Area[]; families: Family[]; prompts: Prompt[]; skills: Skill[]; plugin: Plugin; groups: Group[]; fixes: Fix[];
  counts: { prompts: number; skills: number };
};

export const sections = C.sections;
export const areas = C.areas;
export const families = C.families;
export const prompts = C.prompts;
// Entries the library replaced keep their page but leave lists, search and the sitemap.
export const listed = prompts.filter((p) => !p.replacedBy);
export const skills = C.skills;
export const plugin = C.plugin;
export const groups = C.groups;
export const fixes = C.fixes;
export const counts = C.counts;

const bySlug = new Map(prompts.map((p) => [p.slug, p]));
const areaBySlug = new Map(areas.map((a) => [a.slug, a]));
const skillByName = new Map(skills.map((s) => [s.name, s]));
const groupById = new Map(groups.map((g) => [g.id, g]));
const fixBySlug = new Map(fixes.map((f) => [f.slug, f]));

export const getPrompt = (slug: string) => bySlug.get(slug);
export const getPromptById = (id: string) => prompts.find((p) => p.id.toLowerCase() === id.toLowerCase());
export const getArea = (slug: string) => areaBySlug.get(slug);
export const getSkill = (name: string) => skillByName.get(name);
export const getGroup = (id: string) => groupById.get(id);
// What a person types to run a skill: /name in Claude Code ($name in Codex).
export const commandOf = (s: { name: string }) => `/${s.name}`;
export const getFix = (slug: string) => fixBySlug.get(slug);
export const sectionOf = (id: string) => sections.find((s) => s.id === id)!;

// The text a person copies from a prompt page; shown in full on the page so the two always match.
export const copyText = (p: Prompt) => p.payload;
export const isCommand = (p: Prompt) => p.sec === "ecmd" || p.sec === "dcmd";
// The three kinds the library filter offers: something to type, a sequence of steps, or a prompt to paste.
export type Kind = "command" | "recipe" | "prompt";
export const kindOf = (p: Prompt): Kind => (isCommand(p) ? "command" : p.sec === "plan" || p.sec === "recipe" ? "recipe" : "prompt");
export const kindLabel = (p: Prompt) =>
  ({ ecmd: "Command", dcmd: "Command", recipe: "Design recipe", plan: "Recipe", think: "Way of working" } as Record<string, string>)[p.sec] || "Investigation";
// What a card or page says the entry does (the same line search and the MCP server give), and when to reach for it.
export { whatOf };
export const whenOf = (p: Prompt) => {
  const w = (p.when || (p.line ? p.use : "") || "").replace(/^Use it (when )?/i, "").trim();
  return w ? w[0].toUpperCase() + w.slice(1).replace(/([^.!?])$/, "$1.") : "";
};
export const copyLabel = (p: Prompt) => (p.sec === "plan" ? (p.split ? "Copy step 1" : "Copy recipe") : p.steps ? "Copy recipe" : p.sec === "ecmd" ? "Copy command" : "Copy prompt");

export const MODES: Record<string, string> = { read: "Changes nothing", repro: "Adds a test that shows it", change: "Suggests a fix" };
export const TOPO: Record<string, string> = { single: "One session", split: "Look first, then fix in a new session" };

// One skill by itself, for any agent that reads skill folders. The whole plugin installs from /install.
export const skillInstall = (s: Skill) => `npx skills add AtlasScope/atlasskills --skill ${s.name}`;

// Ranked search lives in lib/search.ts so tests can run it on the built content.
const ranked = makeSearch(listed, skills);
export const search = (q: string, limit = 10) => ranked(q, limit);
