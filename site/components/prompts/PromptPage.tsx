import Link from "next/link";
import { Crumbs } from "@/components/Crumbs";
import { SkillCards } from "@/components/Cards";
import { Ticks } from "@/components/ui/Ticks";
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

// A prompt's own page: a light title and what it does, one quiet line of where it lives and what it changes, then the
// exact text with its Copy, then when to use it, what it returns, what it needs and its risks as hairline rows. Payload text comes from library/copy.mjs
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

  // Everything that helps decide and run it, as one list of hairline rows under the text.
  const facts = present([["Use it when", when], ["Skip it when", skip], ["You get back", p.ev], ...needs, ...more]);
  const meta2 = [fam && <Link key="f" href={`/prompts?for=${fam.key}`}>{fam.title}</Link>, <Link key="a" href={`/prompts/${a.slug}`}>{a.title}</Link>,
    <span key="k">{KIND[kindOf(p)]}</span>, mode && <span key="m" className={marksChange(p) ? "warn" : undefined}>{mode}</span>,
    p.badge && <span key="b">{p.badge}</span>, p.fresh && <span key="n">New, not yet run on a real project</span>].filter(Boolean);

  return (
    <main className="page pd" data-fam={p.family}>
      <header className="pd-head">
        <Crumbs items={[["Prompts", "/prompts"], [a.title, `/prompts/${a.slug}`], [p.t, `/prompts/${p.slug}`]]} />
        <h1>{p.t}</h1>
        {what && <p className="pd-lead"><Ticks text={what} /></p>}
        <p className="pd-meta">{meta2}</p>
        {to && <p className="pd-replaced">The library now covers this with <Link className="lic" href={`/prompts/${to.slug}`}>{to.t}</Link>. This page stays so old links keep working.</p>}
      </header>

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

        {(p.steps || (p.planSteps && !p.split)) && (
          <section className="pd-sec" aria-labelledby="steps-h">
            <h2 id="steps-h">Steps</h2>
            <ol className="pd-steps" role="list">
              {p.steps ? p.steps.map(([c, d], i) => (
                <li key={i}><span className="pd-steps__n">{i + 1}</span><span className="pd-steps__t"><code>{c}</code><span className="pd-steps__d">{d}</span></span></li>
              )) : p.planSteps!.map((st, i) => (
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

        {(facts.length > 0 || p.src) && (
          <dl className="pd-facts">
            {facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd><Ticks text={v} /></dd></div>)}
            {p.src && <div><dt>Original post</dt><dd><a href={p.src} rel="noopener">{p.src.replace(/^https?:\/\//, "")}</a></dd></div>}
          </dl>
        )}
      </div>

      {p.skills.length > 0 && (
        <section className="pd-sec"><h2>Skills it uses</h2><SkillCards names={p.skills} /></section>
      )}
      {related.length > 0 && (
        <section className="pd-sec"><h2>Related prompts</h2><ul className="lgrid">{related.map((r) => <LibraryCard key={r.slug} p={r} />)}</ul></section>
      )}
    </main>
  );
}
