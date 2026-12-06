import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Crumbs, JsonLd } from "@/components/Crumbs";
import { PromptCards, skillLine } from "@/components/Cards";
import { SaveMenu } from "@/components/SaveMenu";
import { SkillInstall } from "@/components/skills/detail/SkillInstall";
import { Toc } from "@/components/skills/detail/Toc";
import { demote, withAnchors, scrollersFocusable } from "@/components/skills/detail/prose";
import { describe, skillLead } from "@/lib/search";
import { SITE, authEnabled } from "@/lib/site";
import { skills, getSkill, getGroup, plugin } from "@/lib/content";
import "@/components/skills/detail/skill-kit.css";

export const dynamicParams = false;
export const generateStaticParams = () => skills.map((s) => ({ name: s.name }));

const clip = (s: string, n = 155) => (s.length > n ? s.slice(0, n - 1).replace(/\s+\S*$/, "") + "…" : s);

export async function generateMetadata({ params }: { params: Promise<{ name: string }> }): Promise<Metadata> {
  const { name } = await params;
  const s = getSkill(name);
  if (!s) return {};
  return {
    title: { absolute: `${s.name}: agent skill for Claude Code, Codex and Grok Build` },
    description: clip([skillLead(s), describe(s.description).more].filter(Boolean).join(" ")),
    alternates: { canonical: `/skills/${name}`, types: { "text/markdown": `/skills/${name}.md` } },
  };
}

// A skill page answers, in order: what it is for, how it runs, what it is part of, how to install it, and then
// the full SKILL.md to read. Install sits before the text in the source so a phone reaches it first; on wide
// screens it moves to the right rail with the table of contents.
export default async function SkillPage({ params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  const s = getSkill(name);
  if (!s) notFound();
  const g = getGroup(s.group)!;
  const { more, agent } = describe(s.description);
  // The head shows the first thought; the full description is under More about it.
  const full = skillLead(s);
  const line = skillLine(s);
  const lead = line.length > 200 ? line.match(/^.{40,}?[.!?](?=\s)/)?.[0] || line : line;
  // What the lead leaves out, without repeating it.
  const tail = full.startsWith(lead.replace(/\.$/, "")) ? full.slice(lead.replace(/\.$/, "").length).replace(/^[\s.,;:—–-]+/, "") : full;
  const rest = lead !== full && tail ? tail.charAt(0).toUpperCase() + tail.slice(1) : undefined;
  const { html, toc } = withAnchors(scrollersFocusable(demote(s.bodyHtml)));
  const folder = `${SITE.repo}/tree/main/${s.sourcePath}`;
  const files = ["SKILL.md", ...s.files];
  return (
    <main className="page sd" data-group={s.group}>
      <div className="sd-body">
      <header className="sd-head">
        <Crumbs items={[["Skills", "/skills"], [s.name, `/skills/${s.name}`]]} />
        <p className="pd-tags sd-eyebrow"><Link className="pd-fam sd-group" href={`/skills#${g.id}`}>{g.title}</Link></p>
        <h1 translate="no">{s.name}</h1>
        <p className="lead sd-lead">{lead}</p>
        <dl className="sd-spec">
          <div><dt>Runs</dt><dd>{s.typedOnly ? <>Type <code translate="no">/{s.name}</code></> : <>On its own, or type <code translate="no">/{s.name}</code></>}</dd></div>
          <div><dt>Works in</dt><dd>Claude Code and Codex in the <span translate="no">{plugin.name}</span> plugin; any agent with <code>npx skills</code></dd></div>
        </dl>
        {(rest || more || agent) && (
          <details className="sd-agent">
            <summary>More about it</summary>
            {rest && <p>{rest}</p>}
            {more && <p>{more}</p>}
            {agent && <p>{agent}</p>}
          </details>
        )}
        <div className="toolbar">
          {authEnabled() && <SaveMenu kind="skill" refId={s.name} title={s.name} />}
          <a className="btn btn--sm" href={`/skills/${s.name}.md`}>Markdown</a>
          <a className="btn btn--sm" href={folder}>Folder on GitHub</a>
        </div>
      </header>
        <aside className="sd-rail" aria-label="Install and contents">
          <div className="sd-rail__in">
            <SkillInstall s={s} />
            {toc.length > 2 && <Toc items={toc} label="Sections of this skill" />}
          </div>
        </aside>
        <article className="sd-doc" aria-labelledby="skill-doc">
          <div className="sd-doc__head">
            <h2 id="skill-doc" className="sd-doc__h"><span translate="no">SKILL.md</span></h2>
            <a className="lic sd-doc__src" href={`${folder}/SKILL.md`}>View source</a>
          </div>
          {toc.length > 2 && (
            <details className="sd-jump">
              <summary>On this page <span className="sd-jump__n">{toc.length}</span></summary>
              <ol>{toc.map((t) => <li key={t.id}><a href={`#${t.id}`}>{t.text}</a></li>)}</ol>
            </details>
          )}
          <div className="prose sd-prose" dangerouslySetInnerHTML={{ __html: html }} />
        </article>
      </div>

      <div className="sd-foot">
        <section className="sd-files" id="contents" aria-labelledby="sd-files-h">
          <h2 id="sd-files-h" className="sd-sub">In the folder</h2>
          <ul className="sd-filelist">
            {files.map((f) => <li key={f}><a href={`${folder}/${f}`} translate="no"><code>{f}</code></a></li>)}
          </ul>
        </section>
        <section className="sd-credit" id="source" aria-labelledby="sd-credit-h">
          <h2 id="sd-credit-h" className="sd-sub">Credit</h2>
          <div className="credit">
            <p>Written for AtlasSkills. MIT, © AtlasScope. <a className="lic" href={`${SITE.repo}/blob/main/CREDITS.md`}>The credits</a> name the work that informed it.</p>
          </div>
        </section>
      </div>

      {s.prompts.length > 0 && (
        <section className="section" id="prompts"><h2>Prompts that use it</h2><PromptCards slugs={s.prompts} /></section>
      )}

      <JsonLd data={{
        "@context": "https://schema.org", "@type": "SoftwareSourceCode", name: s.name, description: s.description,
        codeRepository: SITE.repo, url: `${SITE.url}/skills/${s.name}`, license: "MIT",
        author: { "@type": "Organization", name: "AtlasScope" },
        isPartOf: { "@type": "SoftwareSourceCode", name: plugin.name, codeRepository: SITE.repo },
      }} />
    </main>
  );
}
