import { Ticks } from "@/components/ui/Ticks";
import Link from "next/link";
import type { ReactNode } from "react";
import { getPrompt, getSkill, getGroup, commandOf, copyText, copyLabel, kindOf, whatOf, type Prompt, type Skill } from "@/lib/content";
import "./prompts/library/library-card.css";
import { skillLead } from "@/lib/search";
import { CopyButton } from "./CopyButton";
import { Star } from "./Star";
import { SkillCard } from "./skills/SkillCard";
import { modeOf, marksChange } from "./prompts/browse/mode";


// Row titles are h3 by default; pass `as="h4"` when rows sit under h3 group headings (collections).
export type RowHeading = "h3" | "h4";

// The one prompt card outside the library index (which has LibraryCard): area pages, Fix, skill detail, collections.
// It looks like the library's card: its family's colour as an edge, kind and what it changes, title, one line on what
// it does, then Star and Copy. The title link stretches over the card; Star and Copy sit above it. `n` numbers it
// (ordered lists such as Fix); `best` marks it Best first and makes its Copy the page's one lit action, so pass it to
// one card per page at most. `action` adds one control after Copy (for example Remove, in collections).
// Put cards in PromptRows, or in a <ul className="prows"> / <ol className="prows prows--ranked"> of <li>s.
const KIND = { command: "Command", recipe: "Recipe", prompt: "Prompt" } as const;
export function PromptRow({ p, n, best, action, as: H = "h3" }: { p: Prompt; n?: number; best?: boolean; action?: ReactNode; as?: RowHeading }) {
  const mode = modeOf(p);
  return (
    <article className={`prow${n != null ? " prow--n" : ""}${best ? " prow--best" : ""}${action ? " prow--action" : ""}`} data-sec={p.sec} data-mode={mode || undefined} data-fam={p.family}>
      <p className="prow__m">
        {n != null && <span className="prow__n" aria-hidden="true">{n}</span>}
        <span className="prow__kind">{KIND[kindOf(p)]}</span>
        {mode && <span className={marksChange(p) ? "warn" : undefined}>{mode}</span>}
        {best && <span className="best">Best first</span>}
        {p.fresh && <span className="best">New</span>}
      </p>
      <H className="prow__t"><Link className="stretch" href={`/prompts/${p.slug}`} translate={p.t.startsWith("/") ? "no" : undefined}>{p.t}</Link></H>
      {whatOf(p) && <p className="prow__d"><Ticks text={whatOf(p)!} /></p>}
      <div className="prow__a">
        <Star kind="prompt" refId={p.id} title={p.t} />
        <CopyButton className={best ? "btn btn--sm card-copy card-copy--best" : "btn btn--sm card-copy"} text={copyText(p)} label={copyLabel(p).replace(/ (prompt|command|recipe)$/, "")} name={`${copyLabel(p)}: ${p.t}`} icon />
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

// A skill as a card (SkillCard), with its group pill. `group={false}` drops the pill where the group is already the
// heading. `action` adds one control after Star (for example Remove, in collections).
export function SkillRow({ s, group = true, action, as }: { s: Skill; group?: boolean; action?: ReactNode; as?: RowHeading }) {
  return <SkillCard name={s.name} group={s.group} groupTitle={group ? getGroup(s.group)!.title : undefined} line={skillLine(s)} typed={s.typedOnly} cmd={commandOf(s)} action={action} as={as} />;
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
