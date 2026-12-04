import { skills, groups, commandOf } from "@/lib/content";
import { skillLine } from "@/components/Cards";
import { AGENTS } from "@/lib/site";

// The small, serialisable view of the plugin that the skills browser needs. Built on the server from
// content/generated.json, so the client gets names and one line each, never the SKILL.md bodies.
export type BrowseSkill = { name: string; group: string; line: string; text: string; typed: boolean; cmd: string };
export type BrowseGroup = { id: string; title: string; line: string; count: number };

export const browseSkills: BrowseSkill[] = skills.map((s) => ({
  name: s.name,
  group: s.group,
  line: skillLine(s),
  // What the filter matches against: name, full description and group, lower-cased once here.
  text: [s.name, s.description, groups.find((g) => g.id === s.group)!.title].join(" ").toLowerCase(),
  typed: s.typedOnly,
  cmd: commandOf(s),
}));

// The groups in the order scripts/catalog.mjs lists them.
export const browseGroups: BrowseGroup[] = groups.map((g) => ({ id: g.id, title: g.title, line: g.line, count: g.skills.length }));

// Agents with a documented install path, straight from AGENTS. `tested` is the recorded clean-environment run, or null.
export const agentSupport = AGENTS.filter((a) => a.id !== "any").map((a) => ({
  id: a.id, label: a.label, tested: a.tested, scope: a.testedScope ?? null, plugin: a.id === "claude" || a.id === "codex",
}));
