import Link from "next/link";
import { Crumbs } from "@/components/Crumbs";
import { SkillCards } from "@/components/Cards";
import { FamilyIcon } from "@/components/prompts/library/FamilyIcon";
import { LibraryCard } from "@/components/prompts/library/LibraryCard";
import { modeOf, marksChange } from "@/components/prompts/browse/mode";
import { CopyButton } from "@/components/CopyButton";
import { SaveMenu } from "@/components/SaveMenu";
import { Payload } from "@/components/prompts/detail/Payload";
import { authEnabled } from "@/lib/site";
import { copyFormat } from "@/lib/copy-format";
import { families, getArea, getPrompt, copyText, copyLabel, kindOf, whatOf, whenOf, TOPO, type Prompt } from "@/lib/content";

type Fact = [string, string | undefined];
const present = (fs: Fact[]) => fs.filter((f): f is [string, string] => Boolean(f[1]));
const KIND = { command: "Command", recipe: "Recipe", prompt: "Prompt" } as const;

function FactList({ items }: { items: [string, string][] }) {
  return <dl className="pd-dl">{items.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>;
}

// A prompt's own page, in the order people decide: what it is and what it changes, when to use it and when not,
// then the exact text and one Copy, then what it returns and what it needs, with risks and notes folded away.
// It wears its problem family's colour, like its card in the library. Payload text comes from library/copy.mjs
// (via the content build) through copyText and is never altered here.
export function PromptPage({ p }: { p: Prompt }) {
  const a = getArea(p.area)!;
  const fam = families.find((f) => f.key === p.family);
  const text = copyText(p);
  const mode = modeOf(p);
  const skip = p.skip || p.skipw;
  const blockLabel = p.steps || p.sec === "plan" ? "As one prompt" : p.sec === "ecmd" ? "Command" : p.sec === "dcmd" ? "Example" : "Prompt";
  const to = p.replacedBy ? getPrompt(p.replacedBy) : undefined;
  const when = whenOf(p);
  const what = whatOf(p);
  const lines = text.split("\n").length;
  const prose = ["investigation", "thinking", "plan"].includes(copyFormat(p));
  const md = <a className="btn btn--sm btn--ghost pd-md" href={`/prompts/${p.slug}.md`}>Markdown</a>;
  const save = authEnabled() ? <SaveMenu kind="prompt" refId={p.id} title={p.t} /> : null;
  const meta = <><span>{lines === 1 ? "1 line" : `${lines} lines`}</span><code translate="no">{p.id}</code></>;

  const needs = present([["Sessions", p.top ? TOPO[p.top] : undefined], ["Tools", p.tools], ["Works on", p.plat], ["Best for", p.best]]);
  const more = present([["Avoid", p.avoid], ["Watch for", p.blind], ["Also called", p.aka], ["Notes", p.note]]);
  const related = p.related.map((s) => getPrompt(s)).filter((x): x is Prompt => Boolean(x));

  return (
    <main className="page pd" data-fam={p.family}>
      <header className="page-head pd-head">
        <Crumbs items={[["Prompts", "/prompts"], [a.title, `/prompts/${a.slug}`], [p.t, `/prompts/${p.slug}`]]} />
        <p className="pd-tags">
          {fam && <Link className="pd-fam" href={`/prompts?for=${fam.key}`}><span className="pd-fam__i"><FamilyIcon k={fam.key} /></span>{fam.title}</Link>}
          <Link className="pd-tag" href={`/prompts/${a.slug}`}>{a.title}</Link>
        </p>
        <h1>{p.t}</h1>
        {what && <p className="lead">{what}</p>}
        <p className="pd-badges">
          <span className="pd-badge pd-badge--kind">{KIND[kindOf(p)]}</span>
          {mode && <span className={`pd-badge${marksChange(p) ? " pd-badge--change" : ""}`}>{mode}</span>}
          {p.badge && <span className="pd-badge">{p.badge}</span>}
          {p.fresh && <span className="pd-badge">New, not yet run on a real project</span>}
        </p>
        {to && <p className="pd-replaced">The library now covers this with <Link className="lic" href={`/prompts/${to.slug}`}>{to.t}</Link>. This page stays so old links keep working.</p>}
      </header>

      {(when || skip) && (
        <dl className="pd-fit">
          {when && <div className="pd-fit__c pd-fit__c--use"><dt>Use it when</dt><dd>{when}</dd></div>}
          {skip && <div className="pd-fit__c"><dt>Skip it when</dt><dd>{skip}</dd></div>}
        </dl>
      )}

      <div className="pd-main">
        {p.split && p.planSteps ? (
          <Payload label="Steps" meta={<><span>{p.planSteps.length} steps, one per message</span><code translate="no">{p.id}</code></>} text={text} copyLabel={copyLabel(p)} actions={<>{save}{md}</>} title={p.t} steps={p.planSteps.map((st) => st.copy)}>
            <p className="pd-steps__note">Run one step per message. Start a fresh chat for each investigation, and read the result before the next step.</p>
            <ol className="pd-steps pd-steps--copy" role="list">
              {p.planSteps.map((st, i) => (
                <li key={i}>
                  <span className="pd-steps__n">{i + 1}</span>
                  <span className="pd-steps__t">
                    {st.slug ? <Link className="lic" href={`/prompts/${st.slug}`}>{st.label}</Link> : st.kind === "command" ? <code>{st.label}</code> : <b>{st.label}</b>}
                    <span className="pd-steps__d">{st.note}</span>
                  </span>
                  {st.copy ? <span className="pd-stepcopywrap" data-step={i}><CopyButton className="btn btn--sm pd-stepcopy" text={st.copy} label="Copy" name={`Copy step ${i + 1}: ${st.label}`} icon /></span> : null}
                  <div className="pd-stepslot" data-step-slot={i} />
                </li>
              ))}
            </ol>
          </Payload>
        ) : (
          <Payload label={blockLabel} meta={meta} text={text} prose={prose} copyLabel={copyLabel(p)} actions={<>{save}{md}</>} title={p.t} />
        )}

        {p.steps && (
          <section className="pd-card">
            <h2 className="pd-card__h">Steps</h2>
            <ol className="pd-steps" role="list">
              {p.steps.map(([c, d], i) => (
                <li key={i}><span className="pd-steps__n">{i + 1}</span><span className="pd-steps__t"><code>{c}</code><span className="pd-steps__d">{d}</span></span></li>
              ))}
            </ol>
          </section>
        )}

        {p.planSteps && !p.split && (
          <section className="pd-card">
            <h2 className="pd-card__h">Steps</h2>
            <ol className="pd-steps" role="list">
              {p.planSteps.map((st, i) => (
                <li key={i}>
                  <span className="pd-steps__n">{i + 1}</span>
                  <span className="pd-steps__t">
                    {st.slug ? <Link className="lic" href={`/prompts/${st.slug}`}>{st.label}</Link> : st.kind === "command" ? <code>{st.label}</code> : <b>{st.label}</b>}
                    <span className="pd-steps__d">{st.note}</span>
                  </span>
                </li>
              ))}
            </ol>
          </section>
        )}

        {p.gnote && <p className="note pd-gnote">{p.gnote}</p>}

        {(p.ev || needs.length > 0) && (
          <div className="pd-info">
            {p.ev && <section className="pd-card pd-card--get"><h2 className="pd-card__h">What you get back</h2><p className="pd-card__p">{p.ev}</p></section>}
            {needs.length > 0 && <section className="pd-card"><h2 className="pd-card__h">What it needs</h2><FactList items={needs} /></section>}
          </div>
        )}

        {(more.length > 0 || p.src) && (
          <details className="pd-more">
            <summary>Risks and notes</summary>
            <dl className="pd-dl">
              {more.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
              {p.src && <div><dt>Original post</dt><dd><a href={p.src} rel="noopener">{p.src.replace(/^https?:\/\//, "")}</a></dd></div>}
            </dl>
          </details>
        )}
      </div>

      {p.skills.length > 0 && (
        <section className="section"><h2>Skills it uses</h2><SkillCards names={p.skills} /></section>
      )}
      {related.length > 0 && (
        <section className="section"><h2>Related prompts</h2><ul className="lgrid">{related.map((r) => <LibraryCard key={r.slug} p={r} />)}</ul></section>
      )}
    </main>
  );
}
