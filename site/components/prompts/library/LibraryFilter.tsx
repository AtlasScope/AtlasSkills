"use client";
import { Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { FamilyIcon } from "./FamilyIcon";

export type FamilyTile = { key: string; title: string; ask: string; n: number };
type Kind = "" | "prompt" | "command" | "recipe";

const KINDS: [Kind, string][] = [["", "All"], ["prompt", "Prompts"], ["command", "Commands"], ["recipe", "Recipes"]];
// Old section anchors (/prompts#ecmd and friends, linked from area pages and redirects) open the matching kind.
const HASH_KIND: Record<string, Kind> = { ecmd: "command", plan: "recipe", recipe: "recipe", work: "prompt", inv: "prompt" };

// The Prompts library's controls: six problem tiles (wider screens only), then a bar that stays under the header with
// search and one row of choices: the kind, "Changes nothing" and the six problems. The cards themselves are
// server-rendered children; this hides the ones that don't match (by their data-* attributes) and keeps the choice in the address, so a view can be shared.
// Without JavaScript every card shows, grouped by problem.
export function LibraryFilter({ tiles, total, between, children }: { tiles: FamilyTile[]; total: number; between?: ReactNode; children: ReactNode }) {
  const [fam, setFam] = useState("");
  const [kind, setKind] = useState<Kind>("");
  const [reads, setReads] = useState(false);
  const [q, setQ] = useState("");
  const [shown, setShown] = useState(total);
  const results = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  // The address is written only after it has been read, so a re-run of the read (React's dev double effects) sees it intact.
  const [loaded, setLoaded] = useState(false);

  const written = useRef<string | null>(null);

  // Apply a view from the address; anything absent or unknown resets to all.
  const apply = (search: string) => {
    const sp = new URLSearchParams(search);
    const f = sp.get("for") || "";
    setFam(tiles.some((t) => t.key === f) ? f : "");
    const k = (sp.get("kind") || "") as Kind;
    setKind(KINDS.some(([v]) => v === k) ? k : "");
    setReads(sp.get("reads") === "1");
    setQ(sp.get("q") || "");
  };

  // Read the view from the address once; an old section anchor (#ecmd) stands in for a kind.
  useEffect(() => {
    const u = new URL(location.href);
    apply(u.search);
    const hk = HASH_KIND[u.hash.slice(1)];
    if (hk && !u.searchParams.get("kind")) setKind(hk);
    if (hk) requestAnimationFrame(() => bar.current?.scrollIntoView({ block: "start" }));
    setLoaded(true);
  }, [tiles]);

  // Show the matching cards, hide empty problem sections, count, and write the view to the address.
  useEffect(() => {
    const root = results.current;
    if (!root) return;
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    let n = 0;
    root.querySelectorAll<HTMLElement>("[data-card]").forEach((el) => {
      const d = el.dataset;
      const ok = (!fam || d.fam === fam) && (!kind || d.kind === kind) && (!reads || d.reads === "1") && words.every((w) => d.q?.includes(w));
      el.hidden = !ok;
      if (ok) n++;
    });
    root.querySelectorAll<HTMLElement>("[data-fam-sec]").forEach((sec) => { sec.hidden = !sec.querySelector("[data-card]:not([hidden])"); });
    setShown(n);
    if (!loaded) return;
    const u = new URL(location.href);
    const set = (k: string, v: string) => (v ? u.searchParams.set(k, v) : u.searchParams.delete(k));
    set("for", fam); set("kind", kind); set("reads", reads ? "1" : ""); set("q", q.trim());
    u.hash = "";
    written.current = u.search;
    history.replaceState(history.state, "", u.pathname + u.search);
  }, [fam, kind, reads, q, loaded]);

  const pick = (key: string) => {
    setFam((f) => (f === key ? "" : key));
    requestAnimationFrame(() => {
      const top = bar.current?.getBoundingClientRect().top ?? 0;
      if (top > innerHeight * 0.6 || top < 0) bar.current?.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    });
  };
  const clear = () => { setFam(""); setKind(""); setReads(false); setQ(""); };
  const filtered = Boolean(fam || kind || reads || q.trim());

  return (
    <>
      {/* A link to this page with another view (the header's Prompts link, Back) changes the address without remounting.
          A late delivery of an address this page wrote itself no longer matches the bar, so it is ignored. */}
      <Suspense fallback={null}>
        <AddressWatch onChange={(search) => { if (loaded && search !== written.current && search === norm(location.search)) { written.current = search; apply(search); } }} />
      </Suspense>
      <nav className="fams" aria-label="Choose a problem">
        {tiles.map((t) => (
          <button key={t.key} type="button" className="fam" data-fam={t.key} aria-pressed={fam === t.key} onClick={() => pick(t.key)}>
            <span className="fam__i"><FamilyIcon k={t.key} /></span>
            <span className="fam__t">{t.title}</span>
            <span className="fam__ask">{t.ask}</span>
            <span className="fam__n">{t.n}<span className="sr"> prompts</span></span>
          </button>
        ))}
      </nav>
      {between}
      <div className="lbar" ref={bar} id="browse">
        <span id="ecmd" className="lbar__anchor" /><span id="plan" className="lbar__anchor" /><span id="recipe" className="lbar__anchor" />
        <span id="work" className="lbar__anchor" /><span id="inv" className="lbar__anchor" />
        <label className="lbar__search">
          <svg className="i" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><circle cx="11" cy="11" r="6.5" /><path d="m20 20-4.2-4.2" /></svg>
          <span className="sr">Filter prompts</span>
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Filter ${total} prompts`} autoComplete="off" spellCheck={false} />
        </label>
        {/* One row of choices: kind, "Changes nothing", then the problems. It wraps on a wide screen and scrolls sideways on a phone. */}
        <div className="lbar__chips">
          <div className="seg" role="group" aria-label="Kind">
            {KINDS.map(([v, label]) => (
              <button key={label} type="button" aria-pressed={kind === v} onClick={() => setKind(v)}>{label}</button>
            ))}
          </div>
          <button type="button" className="chip" aria-pressed={reads} onClick={() => setReads((r) => !r)}>
            <span className="lbar__dot" aria-hidden="true" />Changes nothing
          </button>
          <span className="lbar__sep" aria-hidden="true" />
          <div className="lbar__fams" role="group" aria-label="Problem">
            <button type="button" className="chip" aria-pressed={!fam} onClick={() => setFam("")}>All problems</button>
            {tiles.map((t) => (
              <button key={t.key} type="button" className="chip" data-fam={t.key} aria-pressed={fam === t.key} onClick={() => setFam(fam === t.key ? "" : t.key)}>
                <span className="chip__dot" aria-hidden="true" />{t.title}
              </button>
            ))}
          </div>
        </div>
        <p className="lbar__count" aria-live="polite">
          {shown === total ? `${total} prompts` : `${shown} of ${total}`}
          {filtered && <button type="button" className="textbtn" onClick={clear}>Clear</button>}
        </p>
      </div>
      <div className="lres" ref={results}>
        {children}
        {shown === 0 && (
          <p className="lres__none">Nothing matches. <button type="button" className="textbtn" onClick={clear}>Clear the filters</button> or try fewer words.</p>
        )}
      </div>
    </>
  );
}

// The address in the form useSearchParams gives it, so the two compare equal however it was typed.
const norm = (search: string) => { const sp = new URLSearchParams(search); return sp.size ? `?${sp}` : ""; };

function AddressWatch({ onChange }: { onChange: (search: string) => void }) {
  const params = useSearchParams();
  const search = params.size ? `?${params}` : "";
  // Only a later change counts: this mounts after hydration, when the page has already read the address itself.
  const seen = useRef<string | null>(null);
  useEffect(() => {
    if (seen.current !== null && seen.current !== search) onChange(search);
    seen.current = search;
  }, [search]);
  return null;
}
