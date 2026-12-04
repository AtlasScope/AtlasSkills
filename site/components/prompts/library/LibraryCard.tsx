import Link from "next/link";
import { copyText, copyLabel, kindOf, whatOf, type Prompt } from "@/lib/content";
import { CopyButton } from "@/components/CopyButton";
import { Star } from "@/components/Star";
import { modeOf, marksChange } from "../browse/mode";
import "./library-card.css";

const KIND: Record<string, string> = { command: "Command", recipe: "Recipe", prompt: "Prompt" };

// The words the library filter matches, lower-cased: id, title, command, what it does, when to use it.
const haystack = (p: Prompt) => [p.id, p.t, p.cmd, p.aka, whatOf(p), p.when, p.group].filter(Boolean).join(" ").toLowerCase();

// One prompt in the Prompts library: its family's colour as an edge, kind and effect, title, one line on what it does,
// then Star and Copy. The title link stretches over the card; Star, Copy and the preview sit above it.
// data-* carry what the filter needs (LibraryFilter), so the cards render on the server and filter without a refetch.
export function LibraryCard({ p }: { p: Prompt }) {
  const kind = kindOf(p);
  const mode = modeOf(p);
  // "Changes nothing": read-only prompts plus commands that only report or advise.
  const reads = !marksChange(p) && (p.mode === "read" || p.dmode === "Report only" || p.dmode === "Advice");
  return (
    <li className="lc" data-card data-fam={p.family} data-kind={kind} data-reads={reads ? "1" : undefined} data-q={haystack(p)}>
      <div className="lc__top">
        <span className="lc__kind">{KIND[kind]}</span>
        {mode && <span className={`lc__mode${reads ? " lc__mode--reads" : ""}`}>{mode}</span>}
      </div>
      <h3 className="lc__t"><Link className="stretch" href={`/prompts/${p.slug}`} translate={p.t.startsWith("/") ? "no" : undefined}>{p.t}</Link></h3>
      {whatOf(p) && <p className="lc__d">{whatOf(p)}</p>}
      <div className="lc__a">
        <details className="lc__peek">
          <summary>Preview</summary>
          <pre>{copyText(p)}</pre>
        </details>
        <Star kind="prompt" refId={p.id} title={p.t} />
        <CopyButton className="btn btn--sm lc__copy" text={copyText(p)} label={copyLabel(p).replace(/ (prompt|command|recipe)$/, "")} name={`${copyLabel(p)}: ${p.t}`} icon />
      </div>
    </li>
  );
}
