import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { Crumbs } from "@/components/Crumbs";
import { PromptRows, SkillCards } from "@/components/Cards";
import { fixes, getFix, getPrompt } from "@/lib/content";
import "../fix.css";

export const dynamicParams = false;
export const generateStaticParams = () => fixes.map((f) => ({ problem: f.slug }));

export async function generateMetadata({ params }: { params: Promise<{ problem: string }> }): Promise<Metadata> {
  const { problem } = await params;
  const f = getFix(problem);
  if (!f) return {};
  const first = f.prompts.map(getPrompt).filter(Boolean).slice(0, 3).map((p) => p!.t.toLowerCase());
  return {
    title: { absolute: `${f.title}: how to find the cause with an AI agent` },
    description: `${f.prompts.length} prompts to paste into Claude Code, Codex or Grok Build when ${f.scope === "database" ? "your database shows this" : "your app shows this"}, starting with ${first.join(", ")}.`.slice(0, 160),
    alternates: { canonical: `/fix/${problem}`, types: { "text/markdown": `/fix/${problem}.md` } },
  };
}

// An ordered route in the prompt page's light style: the shared prompt rows as a numbered list, the first marked Best
// first, so the order the page promises is the order you read. Skills that help and the other symptoms close the page.
export default async function FixPage({ params }: { params: Promise<{ problem: string }> }) {
  const { problem } = await params;
  const f = getFix(problem);
  if (!f) notFound();
  const skillNames = [...new Set(f.prompts.flatMap((s) => getPrompt(s)?.skills || []))];
  const others = fixes.filter((x) => x.scope === f.scope && x.slug !== f.slug);
  const db = f.scope === "database";
  // The page wears its first prompt's family colour, so the numbers and Copy buttons match.
  const fam = getPrompt(f.prompts[0])?.family || (db ? "data" : "broken");
  const n = f.prompts.filter(getPrompt).length;
  return (
    <main className="page pd fix-page" data-fam={fam}>
      <header className="pd-head">
        <Crumbs items={[["Fix a problem", "/fix"], [f.title, `/fix/${f.slug}`]]} />
        <h1>{f.title}</h1>
        <p className="pd-lead">Try these in order, starting with the first.</p>
        <p className="pd-meta"><Link href="/fix">{db ? "In your PostgreSQL database" : "In your app"}</Link><span>{n === 1 ? "1 prompt" : `${n} prompts`}</span></p>
      </header>
      <section className="fix-steps" aria-labelledby="try-h">
        <h2 id="try-h" className="sr">Prompts to try, in order</h2>
        <PromptRows slugs={f.prompts} ordered />
      </section>
      {skillNames.length > 0 && <section className="pd-sec"><h2>Skills that help</h2><SkillCards names={skillNames} /></section>}
      {others.length > 0 && (
        <nav className="pd-sec others" aria-labelledby="others-h">
          <h2 id="others-h">{db ? "Other database symptoms" : "Other symptoms in your app"}</h2>
          <ul>{others.map((x) => <li key={x.slug}><Link href={`/fix/${x.slug}`}>{x.title}</Link></li>)}</ul>
        </nav>
      )}
    </main>
  );
}
