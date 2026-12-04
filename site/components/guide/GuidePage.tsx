import Link from "next/link";
import { notFound } from "next/navigation";
import { Crumbs } from "@/components/Crumbs";
import { CopyButton } from "@/components/CopyButton";
import { GuideNext, StepMeter } from "@/components/GuideProgress";
import { GUIDES, LESSONS, type GuideKey } from "@/lib/start";

const ARROW = (d: string) => <svg className="i" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>;
const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

// One step of the first-app guide or one lesson: where you are, one or two sentences, the thing to do, what you
// should see, what to do if it goes wrong (folded away), then Back and Next. The first action is the page's one lit
// action. The last step leads into the first lesson; the last lesson into Fix a problem.
export function GuidePage({ guide, slug }: { guide: GuideKey; slug: string }) {
  const g = GUIDES[guide];
  const i = g.items.findIndex((s) => s.slug === slug);
  if (i < 0) notFound();
  const s = g.items[i], prev = g.items[i - 1], next = g.items[i + 1];
  const back: [string, string] = prev ? [`Back: ${prev.title}`, `${g.base}/${prev.slug}`] : ["Get started", "/start"];
  const after: [string, string] = next ? [`Next: ${next.title}`, `${g.base}/${next.slug}`]
    : guide === "start" ? [`Next: ${LESSONS[0].title}`, `/learn/${LESSONS[0].slug}`] : ["Fix a real problem", "/fix"];
  const links = s.actions.filter((a) => a.kind === "link");
  return (
    <main className="page gp">
      <header className="page-head gp__head">
        <Crumbs items={[["Get started", "/start"], [`${g.noun} ${i + 1} of ${g.items.length}`, `${g.base}/${s.slug}`]]} />
        <StepMeter items={g.items} base={g.base} store={g.store} current={s.slug} noun={g.noun} />
        <h1>{s.title}</h1>
        <p className="lead">{s.body}</p>
      </header>

      {s.actions.map((a, n) => a.kind === "copy" && (
        <div className={n === 0 ? "block glass" : "block"} key={a.label}>
          <div className="block__head"><span>{cap(a.label.replace(/^Copy (the )?/, ""))}</span><CopyButton className={n === 0 ? "btn btn--sm btn--brand" : undefined} text={a.text} label={a.label} /></div>
          <pre>{a.text}</pre>
        </div>
      ))}
      {links.length > 0 && (
        <ul className="gp__links" aria-label={`Links for this ${g.noun.toLowerCase()}`}>
          {links.map((a) => a.kind === "link" && <li key={a.label}><a className={a === s.actions[0] ? "btn btn--brand" : "btn"} href={a.href}>{a.label}{ARROW("M7 17L17 7M9 7h8v8")}</a></li>)}
        </ul>
      )}

      <section className="gp__see" aria-labelledby="see-h">
        <h2 id="see-h"><span className="gp__tick" aria-hidden="true">{ARROW("M5 12.5l4.5 4.5L19 7.5")}</span>You should see</h2>
        <p>{s.expect}</p>
      </section>

      <details className="gp__off">
        <summary>If something’s off</summary>
        <dl>{s.wrong.map(([see, fix]) => <div key={see}><dt>{see}</dt><dd>{fix}</dd></div>)}</dl>
      </details>

      <nav className="gp__nav" aria-label={`${g.noun}s`}>
        <Link className="btn btn--ghost gp__back" href={back[1]}>{ARROW("M19 12H5M11 6l-6 6 6 6")}{back[0]}</Link>
        <GuideNext store={g.store} current={s.slug} href={after[1]}>{after[0]}</GuideNext>
      </nav>
    </main>
  );
}

export const guideTitle = (guide: GuideKey, slug: string) => {
  const g = GUIDES[guide], i = g.items.findIndex((s) => s.slug === slug);
  return i < 0 ? null : { s: g.items[i], n: i + 1 };
};
