import Link from "next/link";
import { AGENTS } from "@/lib/site";
import { skillInstall, type Skill } from "@/lib/content";
import { InstallPanel } from "./InstallPanel";

// Two ways in, each shown exactly as it copies: the whole plugin (the Claude Code steps from AGENTS, unchanged), or
// this skill's folder alone for any agent. Each says how the skill starts: /name in Claude Code, $name in Codex.
export function SkillInstall({ s }: { s: Skill }) {
  const cc = <code translate="no">/{s.name}</code>, cx = <code translate="no">${s.name}</code>;
  const run = s.typedOnly ? <>To run it, type {cc} in Claude Code or {cx} in Codex.</> : <>It starts automatically, or type {cc} in Claude Code or {cx} in Codex.</>;
  return (
    <InstallPanel id="install" title="Install" options={[
      { id: "plugin", label: "AtlasSkills", text: AGENTS.find((a) => a.id === "claude")!.steps.join("\n"), copyName: "Copy the Claude Code commands that install AtlasSkills",
        note: <>Claude Code, with every other AtlasSkills command. {s.typedOnly ? <>Then type {cc} to run it.</> : <>It starts automatically, or type {cc}.</>} Codex, Grok Build and the paste-in message are on the <Link className="lic" href="/install">install page</Link>.</> },
      { id: "skill", label: "This skill", text: skillInstall(s), copyName: `Copy the command that installs ${s.name}`,
        note: <>Any agent. Installs this skill alone. {run}</> },
    ]} />
  );
}
