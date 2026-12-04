"use client";
import Link from "next/link";
import { useEffect, useState } from "react";

// Progress through the first-app guide or the lessons, kept in this browser only. A step counts as done
// once the reader presses Next on it. Nothing is sent anywhere; clearing site data resets it.
type Item = { slug: string; title: string; goal?: string };
const KEY = (store: string) => `agent-kit:done:${store}`;

function read(store: string): string[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(KEY(store)) || "[]");
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch { return []; }
}

function useDone(store: string) {
  return useProgress(store).done;
}

// The same, plus whether this browser's record has been read yet (it can't be during the server render).
function useProgress(store: string) {
  const [state, setState] = useState<{ done: string[]; loaded: boolean }>({ done: [], loaded: false });
  useEffect(() => { setState({ done: read(store), loaded: true }); }, [store]);
  return state;
}

const Check = () => <svg className="i" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>;

// The hub's lit action: Start (the first item) for a new reader, Continue with the count once they have begun, and
// `after` once everything is done. Until this browser's record is read it keeps its place but stays hidden, so it never
// shows Start to someone who has begun. Without `lead` it is a quiet Continue, shown only once the reader has begun.
export function GuideResume({ items, base, store, lead, after }: { items: Item[]; base: string; store: string; lead?: boolean; after?: [string, string] }) {
  const { done, loaded } = useProgress(store);
  const next = items.find((s) => !done.includes(s.slug));
  const n = items.filter((s) => done.includes(s.slug)).length;
  const go: [string, string] | undefined = next ? [`${n ? "Continue" : "Start"}: ${next.title}`, `${base}/${next.slug}`] : after;
  if (!lead && (!n || !next)) return null;
  return (
    <p className="guide-resume" data-pending={loaded ? undefined : ""}>
      {go && <Link className={lead ? "btn btn--brand" : "btn btn--sm"} href={go[1]} tabIndex={loaded ? undefined : -1}>{go[0]}</Link>}
      {n > 0 && <span><i className="led is-on" aria-hidden="true" />{n} of {items.length} done</span>}
    </p>
  );
}

// The steps or lessons on the hub, as numbered cards; a finished one shows a tick.
export function GuideCards({ items, base, store, label }: { items: Item[]; base: string; store: string; label: string }) {
  const done = useDone(store);
  return (
    <ol className="gcards" aria-label={label}>
      {items.map((s, i) => {
        const d = done.includes(s.slug);
        return (
          <li key={s.slug} className={d ? "is-done" : undefined}>
            <Link href={`${base}/${s.slug}`}>
              <span className="gcards__n" aria-hidden="true">{d ? <Check /> : i + 1}</span>
              <strong>{s.title}</strong>
              {s.goal && <span className="gcards__d">{s.goal}</span>}
              {d && <span className="sr"> (done)</span>}
            </Link>
          </li>
        );
      })}
    </ol>
  );
}

// The progress meter under a step or lesson title: one segment per item, finished ones lit, this one solid.
// Each segment is a link, so the meter doubles as a jump bar.
export function StepMeter({ items, base, store, current, noun }: { items: Item[]; base: string; store: string; current: string; noun: string }) {
  const done = useDone(store);
  const here = items.findIndex((s) => s.slug === current);
  const n = items.filter((s) => done.includes(s.slug)).length;
  return (
    <nav className="meter" aria-label={`${noun} ${here + 1} of ${items.length}`}>
      <ol style={{ "--tight": items.length > 6 ? Math.ceil(items.length / 2) : items.length } as React.CSSProperties}>
        {items.map((s, i) => {
          const d = done.includes(s.slug), now = s.slug === current;
          return (
            <li key={s.slug} className={[now && "is-here", d && "is-done"].filter(Boolean).join(" ") || undefined}>
              <Link href={`${base}/${s.slug}`} aria-current={now ? "step" : undefined} title={s.title}>
                <span className="sr">{noun} {i + 1}: {s.title}{d ? " (done)" : ""}</span>
              </Link>
            </li>
          );
        })}
      </ol>
      {n > 0 && <p className="meter__label"><i className="led is-on" aria-hidden="true" />{n} of {items.length} done</p>}
    </nav>
  );
}

// The Next button: marks this item done in the browser, then follows the link.
export function GuideNext({ href, store, current, children }: { href: string; store: string; current: string; children: React.ReactNode }) {
  return (
    <Link className="btn btn--lg btn--brand guide-next" href={href} onClick={() => {
      try { const d = read(store); if (!d.includes(current)) localStorage.setItem(KEY(store), JSON.stringify([...d, current])); } catch {}
    }}>{children}<svg className="i" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg></Link>
  );
}
