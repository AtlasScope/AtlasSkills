import Link from "next/link";
import type { Metadata } from "next";
import { JsonLd } from "@/components/Crumbs";
import { CopyButton } from "@/components/CopyButton";
import { FamilyIcon } from "@/components/prompts/library/FamilyIcon";
import { LibraryCard } from "@/components/prompts/library/LibraryCard";
import { LibraryFilter, type FamilyTile } from "@/components/prompts/library/LibraryFilter";
import { STARTS, RETIRED_STARTS } from "@/lib/starts";
import { SITE } from "@/lib/site";
import { families, listed, counts, getPromptById, getArea, copyText, copyLabel, type Prompt } from "@/lib/content";
import "./prompts.css";

export const metadata: Metadata = {
  title: "Prompts for AI coding agents",
  description: `${counts.prompts} copyable prompts, commands and recipes for Claude Code, Codex and Grok Build, grouped by the problem you have: something broken or slow, data, design, shipping, product, and working with your agent.`,
  alternates: { canonical: "/prompts", types: { "text/markdown": "/prompts.md" } },
};

// The Prompts library, problem first: six coloured ways in, four starting points, then every prompt as a card,
// grouped by problem and filtered in place (LibraryFilter). Area pages (/prompts/<area>) and prompt pages keep
// their addresses; the old section anchors (#ecmd and friends) open the matching kind.
export default function Prompts() {
  const byFam = new Map(families.map((f) => [f.key, listed.filter((p) => p.family === f.key)]));
  const tiles: FamilyTile[] = families.map((f) => ({ key: f.key, title: f.title, ask: f.ask, n: byFam.get(f.key)!.length }));
  // A pick that no longer resolves (or has a successor) drops out instead of breaking the page.
  const starts = STARTS.map((s) => ({ s, p: getPromptById(s.pick) })).filter((x): x is { s: (typeof STARTS)[number]; p: Prompt } => Boolean(x.p && !x.p.replacedBy));
  const crumbs = { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
    { "@type": "ListItem", position: 1, name: "AtlasSkills", item: `${SITE.url}/` },
    { "@type": "ListItem", position: 2, name: "Prompts", item: `${SITE.url}/prompts` },
  ] };

  return (
    <main className="page plib">
      <JsonLd data={crumbs} />
      <header className="plib__head">
        <h1>Prompts</h1>
        <p className="plib__lead">{counts.prompts} prompts for Claude Code, Codex and Grok Build. Pick your problem, copy one, paste it into your agent.</p>
      </header>
      <LibraryFilter
        tiles={tiles}
        total={counts.prompts}
        between={
          <section className="starts2" aria-labelledby="h-start">
            {RETIRED_STARTS.map((id) => <span key={id} id={id} className="lbar__anchor" />)}
            <h2 id="h-start" className="plib__h">Start here</h2>
            <ul className="starts2__list">
              {starts.map(({ s, p }) => (
                <li key={s.slug} id={s.slug} className="st" data-fam={p.family}>
                  <span className="st__i"><FamilyIcon k={p.family || ""} /></span>
                  <h3 className="st__job">{s.job}</h3>
                  <p className="st__pick"><Link className="stretch" href={`/prompts/${p.slug}`} translate={p.t.startsWith("/") ? "no" : undefined}>{p.cmd || p.t}</Link></p>
                  <p className="st__when">{s.useWhen}</p>
                  <CopyButton className="btn btn--sm card-copy st__copy" text={copyText(p)} label={copyLabel(p)} name={`${copyLabel(p)}: ${s.job}`} icon />
                </li>
              ))}
            </ul>
          </section>
        }
      >
        {families.map((f) => (
          <section key={f.key} className="fsec" id={`fam-${f.key}`} data-fam-sec data-fam={f.key} aria-labelledby={`h-${f.key}`}>
            <div className="fsec__head">
              <span className="fsec__i"><FamilyIcon k={f.key} /></span>
              <h2 id={`h-${f.key}`} className="plib__h">{f.title}</h2>
              <span className="fsec__n">{byFam.get(f.key)!.length}</span>
              <p className="fsec__ask">{f.ask}</p>
              <nav className="fsec__areas" aria-label={`${f.title}: pages`}>
                {f.areas.map((slug) => { const a = getArea(slug)!; return <Link key={slug} href={`/prompts/${slug}`}>{a.title}</Link>; })}
              </nav>
            </div>
            <ul className="lgrid">
              {byFam.get(f.key)!.map((p) => <LibraryCard key={p.slug} p={p} />)}
            </ul>
          </section>
        ))}
      </LibraryFilter>
    </main>
  );
}
