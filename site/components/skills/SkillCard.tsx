import Link from "next/link";
import type { ReactNode } from "react";
import { Star } from "@/components/Star";

// The one skill card, on the Skills index and everywhere else a skill is listed (Fix, prompt pages, collections).
// It mirrors the prompt card: an optional group pill on top, the name, one line on what it does, then Star and how
// it starts. Plain props so the client-side skills browser can render it without loading the catalogue.
// `groupTitle` is left out where the group is already the section heading (the Skills index).
// `action` adds one control after Star (for example Remove, in collections).
export type SkillCardProps = {
  name: string; group: string; groupTitle?: string; line: string; typed: boolean; cmd: string;
  action?: ReactNode; as?: "h3" | "h4";
};

export function SkillCard({ name, group, groupTitle, line, typed, cmd, action, as: H = "h3" }: SkillCardProps) {
  return (
    <article className={action ? "srow srow--action" : "srow"} data-group={group}>
      {groupTitle && <p className="srow__m"><span className="srow__group">{groupTitle}</span></p>}
      <H className="srow__t"><Link className="stretch" href={`/skills/${name}`} translate="no">{name}</Link></H>
      <p className="srow__d">{line}</p>
      <div className="srow__a">
        <Star kind="skill" refId={name} title={name} />
        {action}
        {/* How it starts: typed-only skills name their command; the rest start on their own and can also be typed. */}
        <span className="srow__start">{typed ? <>Type <code translate="no">{cmd}</code> to run</> : <>Starts automatically, or type <code translate="no">{cmd}</code></>}</span>
      </div>
    </article>
  );
}
