import Link from "next/link";
import type { Metadata } from "next";
import { Crumbs } from "@/components/Crumbs";
import { JourneyPath } from "@/components/guide/JourneyPath";
import { FixFilter } from "@/components/guide/FixFilter";
import { FamilyIcon } from "@/components/prompts/library/FamilyIcon";
import { fixes, getPrompt } from "@/lib/content";
import "./fix.css";

export const metadata: Metadata = {
  title: "Fix a problem with an AI coding agent",
  description: "Pick the symptom you see in your app or PostgreSQL database and get the agent prompts to try first.",
  alternates: { canonical: "/fix", types: { "text/markdown": "/fix.md" } },
};

const SCOPES = [["code", "In your app", "broken"], ["database", "In your PostgreSQL database", "data"]] as const;

// Symptom first: what you might be seeing as cards, app and database each in its problem family's colour, each card
// with how many prompts it holds. The symptom's
// page picks the prompt to start with. A filter narrows the rows as you type (it also matches the prompts' titles).
export default function Fix() {
  return (
    <main className="page fix-hub">
      <div className="hub-top">
        <Crumbs items={[["Fix a problem", "/fix"]]} />
        <JourneyPath current="/fix" />
      </div>
      <div className="page-head">
        <h1>Fix a problem</h1>
        <p className="lead ink2">Pick what you see. Each page lists the prompts to try first, in order.</p>
      </div>
      <FixFilter total={fixes.length} />
      <div className="symptoms">
        {SCOPES.map(([scope, label, fam]) => {
          const list = fixes.filter((f) => f.scope === scope);
          return (
            <section key={scope} className="symptoms__group" data-fix-group data-fam={fam} aria-labelledby={`fix-${scope}`}>
              <h2 id={`fix-${scope}`}><span className="symptoms__i"><FamilyIcon k={fam} /></span>{label} <span data-fix-count>{list.length}</span></h2>
              <ul>
                {list.map((f) => {
                  return (
                    <li key={f.slug} data-fam={getPrompt(f.prompts[0])?.family} data-fix={`${f.title} ${f.prompts.map((s) => getPrompt(s)?.t || "").join(" ")}`.toLowerCase()}>
                      <Link href={`/fix/${f.slug}`}>
                        <span className="symptom__t">{f.title}</span>
                        <span className="symptom__n">{f.prompts.length} {f.prompts.length === 1 ? "prompt" : "prompts"}</span>
                        <svg className="symptom__go" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M3 8h10M9 4l4 4-4 4" /></svg>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>
    </main>
  );
}
