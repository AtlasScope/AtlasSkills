import type { Metadata } from "next";
import { Crumbs } from "@/components/Crumbs";
import { counts, plugin } from "@/lib/content";
import { SITE } from "@/lib/site";
import { AgentSupport } from "@/components/skills/browse/AgentSupport";
import { SkillBrowser } from "@/components/skills/browse/SkillBrowser";
import { browseGroups, browseSkills } from "@/components/skills/browse/data";
import "@/components/skills/browse/browse.css";

export const metadata: Metadata = {
  title: "Agent skills for Claude Code, Codex and Grok Build",
  description: `One plugin with ${counts.skills} agent skills for design, writing, product and engineering, each with its full SKILL.md.`,
  alternates: { canonical: "/skills", types: { "text/markdown": "/skills.md" } },
};

export default function Skills() {
  return (
    <main className="page skills-page">
      <div className="browse-head">
        <div className="page-head">
          <Crumbs items={[["Skills", "/skills"]]} />
          <h1>Agent skills</h1>
          <p className="lead ink2">
            {counts.skills} skills in one plugin, all written for AtlasSkills and MIT licensed. <a className="lic" href="/install">Install it once</a> and type a command to run one.{" "}
            <a className="lic" href={`${SITE.repo}/blob/main/CREDITS.md`}>Credits</a>.
          </p>
        </div>
        <AgentSupport />
      </div>
      <SkillBrowser skills={browseSkills} groups={browseGroups} plugin={{ name: plugin.name, version: plugin.version }} />
    </main>
  );
}
