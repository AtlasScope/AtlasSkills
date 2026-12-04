import Link from "next/link";
import type { ReactNode } from "react";
import { getPrompt, getSkill, getGroup, copyText, copyLabel, whatOf, whenOf, type Prompt, type Skill } from "@/lib/content";
import { skillLead } from "@/lib/search";
import { CopyButton } from "./CopyButton";
import { Star } from "./Star";
import { modeOf, marksChange } from "./prompts/browse/mode";


// Row titles are h3 by default; pass `as="h4"` when rows sit under h3 group headings (collections).
export type RowHeading = "h3" | "h4";

// The one prompt row, used wherever the site lists prompts: area pages, Fix, prompt and skill detail, collections.
// Id, title and what it finds, when to use it, what it changes, then Star and Copy. The title link stretches over the
// row; Star and Copy sit above it. `n` numbers the row (ordered lists such as Fix); `best` marks it Best first and
// makes its Copy the page's one lit action, so pass it to one row per page at most.
// `action` adds one control after Copy (for example Remove, in collections); it sits above the row link.
// Put rows in PromptRows, or in a <ul className="prows"> / <ol className="prows prows--ranked"> of <li>s.
export function PromptRow({ p, n, best, action, as: H = "h3" }: { p: Prompt; n?: number; best?: boolean; action?: ReactNode; as?: RowHeading }) {
  const mode = modeOf(p);
  return (
    <article className={`prow${n != null ? " prow--n" : ""}${best ? " prow--best" : ""}${action ? " prow--action" : ""}`} data-sec={p.sec} data-mode={mode || undefined}>
      {n != null && <span className="prow__n" aria-hidden="true">{n}</span>}
      <code className="pid prow__id" translate="no">{p.id}</code>
      <div className="prow__main">
        <H className="prow__t"><Link className="stretch" href={`/prompts/${p.slug}`} translate={p.t.startsWith("/") ? "no" : undefined}>{p.t}</Link></H>
        {whatOf(p) && <p className="prow__d">{whatOf(p)}</p>}
        {whenOf(p) && <p className="prow__w"><b>Use it when:</b> {whenOf(p)}</p>}
      </div>
      <p className="prow__m">
        {best && <span className="best">Best first</span>}
        {p.fresh && <span className="best">New</span>}
        {mode && <span className={marksChange(p) ? "warn" : undefined}>{mode}</span>}
      </p>
      <div className="prow__a">
        <Star kind="prompt" refId={p.id} title={p.t} />
        <CopyButton className={best ? "btn btn--brand" : "btn"} text={copyText(p)} label={copyLabel(p)} name={`${copyLabel(p)}: ${p.t}`} icon />
        {action}
      </div>
    </article>
  );
}

// A list of prompt rows. `ordered` makes it an <ol> with numbered rows and the first marked Best first (Fix pages:
// "Prompts to try, in order"). `action` gives each row its trailing control. Each item carries its mode so the
// area filter can show or hide it.
export function PromptRows({ slugs, ordered, action, as }: { slugs: string[]; ordered?: boolean; action?: (p: Prompt) => ReactNode; as?: RowHeading }) {
  const list = slugs.map(getPrompt).filter((p): p is Prompt => Boolean(p));
  const items = list.map((p, i) => (
    <li key={p.slug} data-mode={modeOf(p) || undefined}><PromptRow p={p} n={ordered ? i + 1 : undefined} best={ordered && i === 0} action={action?.(p)} as={as} /></li>
  ));
  return ordered ? <ol className="prows prows--ranked">{items}</ol> : <ul className="prows">{items}</ul>;
}

// Older names, kept so existing pages keep working. PromptCard is PromptRow; PromptCards is PromptRows with `rank`
// for `ordered`.
export function PromptCard({ p, best }: { p: Prompt; best?: boolean }) {
  return <PromptRow p={p} best={best} />;
}
export function PromptCards({ slugs, rank }: { slugs: string[]; rank?: boolean }) {
  return <PromptRows slugs={slugs} ordered={rank} />;
}

// A skill's line on a card: its person-facing lead (skillLead skips trigger rules), cut at a dash or semicolon so a
// row stays short without stopping mid-thought.
export const skillLine = (sk: { description: string }) => {
  const s = skillLead(sk);
  const cut = s.search(/\s[—–-]\s|;\s/);
  return cut > 20 ? s.slice(0, cut).replace(/[,:]$/, "") + "." : s;
};

// One skill row: name and Star, its group, then one line on what it does. `action` adds one control
// after Star (for example Remove, in collections). Put rows in SkillCards, or in a <ul className="srows"> of <li>s.
export function SkillRow({ s, group = true, action, as: H = "h3" }: { s: Skill; group?: boolean; action?: ReactNode; as?: RowHeading }) {
  return (
    <article className={action ? "srow srow--action" : "srow"} data-group={s.group}>
      <div className="srow__top">
        <H className="srow__t"><Link className="stretch" href={`/skills/${s.name}`} translate="no">{s.name}</Link></H>
        <div className="srow__a">
          <Star kind="skill" refId={s.name} title={s.name} />
          {action}
        </div>
      </div>
      {group && <p className="srow__m"><span>{getGroup(s.group)!.title}</span></p>}
      <p className="srow__d">{skillLine(s)}</p>
    </article>
  );
}

// Skills as rows, on the Fix, prompt and collection pages. `action` gives each row its trailing
// control.
export function SkillCards({ names, group = true, action, as }: { names: string[]; group?: boolean; action?: (s: Skill) => ReactNode; as?: RowHeading }) {
  const list = names.map((n) => getSkill(n)).filter((s): s is Skill => Boolean(s));
  return (
    <ul className="srows">
      {list.map((s) => <li key={s.name}><SkillRow s={s} group={group} action={action?.(s)} as={as} /></li>)}
    </ul>
  );
}
