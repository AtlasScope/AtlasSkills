import Link from "next/link";
import { Suspense } from "react";
import { Crumbs } from "@/components/Crumbs";
import { PromptCards } from "@/components/Cards";
import { AreaFilter } from "@/components/prompts/browse/AreaFilter";
import { modeOf } from "@/components/prompts/browse/mode";
import { FamilyIcon } from "@/components/prompts/library/FamilyIcon";
import { areas, families, getPrompt, sectionOf, type Area, type Prompt } from "@/lib/content";

// An area page: one job's prompts as cards, wearing its problem family's colour. The other pages of the same
// problem sit above as chips, a filter narrows by what an entry changes, and the next page closes the list.
// Owned by the prompt-browsing lane.
export function AreaPage({ a }: { a: Area }) {
  const s = sectionOf(a.sec);
  const fam = families.find((f) => f.key === a.family);
  const siblings = fam ? fam.areas.map((slug) => areas.find((x) => x.slug === slug)!).filter(Boolean) : areas.filter((x) => x.sec === a.sec);
  const at = siblings.findIndex((x) => x.slug === a.slug);
  const next = siblings[at + 1] || (at > 0 ? siblings[0] : undefined);
  const list = a.prompts.map(getPrompt).filter((p): p is Prompt => Boolean(p));
  const tally = new Map<string, number>();
  for (const p of list) { const m = modeOf(p); if (m) tally.set(m, (tally.get(m) || 0) + 1); }
  const count = <p className="lib__count">{list.length} {list.length === 1 ? "prompt" : "prompts"}</p>;
  const options = [...tally].map(([label, n]) => ({ label, n })).sort((x, y) => y.n - x.n);
  const group = fam?.title || s.title;
  return (
    <main className="page lib area" data-fam={a.family}>
      <div className="page-head area-head">
        <Crumbs items={[["Prompts", "/prompts"], [a.title, `/prompts/${a.slug}`]]} />
        {fam && <p className="pd-tags"><Link className="pd-fam" href={`/prompts?for=${fam.key}`}><span className="pd-fam__i"><FamilyIcon k={fam.key} /></span>{fam.title}</Link></p>}
        <h1>{a.title}</h1>
        <p className="lead ink2">{a.blurb || s.blurb}</p>
        {a.sec === "work" && <p className="note">Write your request as usual, then paste one of these after it.</p>}
      </div>
      {siblings.length > 1 && (
        <nav className="sibs" aria-label={`Pages in ${group}`}>
          <ul className="sibs__list">
            {siblings.map((x) => (
              <li key={x.slug}>
                <Link className="sibs__a" href={`/prompts/${x.slug}`} aria-current={x.slug === a.slug ? "page" : undefined}>
                  {x.title} <span className="sibs__n">{x.prompts.length}<span className="sr"> prompts</span></span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
      <section className="area-main" aria-labelledby="h-list">
        <h2 id="h-list" className="sr">{a.title} prompts</h2>
        <div className="lib__bar">
          {options.length > 1 ? (
            <Suspense fallback={count}><AreaFilter listId="area-list" options={options} total={list.length} /></Suspense>
          ) : count}
        </div>
        <div id="area-list"><PromptCards slugs={a.prompts} /></div>
      </section>
      {next && next.slug !== a.slug && (
        <Link className="nextarea" href={`/prompts/${next.slug}`}>
          <span className="nextarea__k">Next in {group}</span>
          <span className="nextarea__t">{next.title} <span className="sibs__n">{next.prompts.length}<span className="sr"> prompts</span></span></span>
          <svg className="nextarea__go" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M3 8h10M9 4l4 4-4 4" /></svg>
        </Link>
      )}
    </main>
  );
}
