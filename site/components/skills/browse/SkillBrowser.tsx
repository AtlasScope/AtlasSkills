"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Star } from "@/components/Star";
import type { BrowseGroup, BrowseSkill } from "./data";

type Section = BrowseGroup & { items: BrowseSkill[] };

// The address bar's query string as a store, so the filters can follow it. Next's router changes the address with
// history.pushState (a header link, a shared link followed from inside the site), which fires no event of its own,
// so pushState and replaceState are wrapped once to announce themselves; Back and Forward arrive as popstate. The
// server snapshot is empty, so the static page renders unfiltered and the URL is read after hydration.
let wrapped = false;
function subscribeSearch(notify: () => void) {
  if (!wrapped) {
    wrapped = true;
    for (const m of ["pushState", "replaceState"] as const) {
      const orig = history[m];
      history[m] = function (this: History, ...a: Parameters<History[typeof m]>) { const r = orig.apply(this, a); window.dispatchEvent(new Event("urlchange")); return r; };
    }
  }
  window.addEventListener("popstate", notify); window.addEventListener("urlchange", notify);
  return () => { window.removeEventListener("popstate", notify); window.removeEventListener("urlchange", notify); };
}
const getSearch = () => location.search;
const getServerSearch = () => "";

// The skills index. The server renders every command under its group with nothing filtered, so it reads the same
// without JavaScript. Filtering happens here and is mirrored into the query string (?q=) so a filtered view can be
// shared. Section ids are the group ids (/skills#design), which the redirects from the old kit pages point at.
export function SkillBrowser({ skills, groups, plugin }: { skills: BrowseSkill[]; groups: BrowseGroup[]; plugin: { name: string; version: string } }) {
  const [q, setQ] = useState("");
  const [current, setCurrent] = useState<string | null>(null);
  const ready = useRef(false);
  const field = useRef<HTMLInputElement>(null);
  const total = skills.length;

  // Follow the URL: the first read after hydration, and every later change to it (the header Skills link, another
  // shared view, Back and Forward). The box's own text is compared trimmed, because the mirror below writes q trimmed
  // and must not eat a space the visitor just typed.
  const search = useSyncExternalStore(subscribeSearch, getSearch, getServerSearch);
  useEffect(() => {
    const fq = (new URLSearchParams(search).get("q") ?? "").trim();
    setQ((cur) => (cur.trim() === fq ? cur : fq));
  }, [search]);

  // Mirror the filter into the URL. Skip the first run: it sees the default before the state read above lands,
  // and writing it would strip a shared ?q=.
  useEffect(() => {
    if (!ready.current) { ready.current = true; return; }
    const u = new URL(location.href);
    if (q.trim()) u.searchParams.set("q", q.trim()); else u.searchParams.delete("q");
    // Old shared links carried who-wrote-it and grouping switches that no longer exist.
    u.searchParams.delete("from"); u.searchParams.delete("by");
    history.replaceState(history.state, "", u.pathname + u.search + u.hash);
  }, [q]);

  const terms = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const shown = useMemo(
    () => skills.filter((s) => terms.every((t) => s.text.includes(t))),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [skills, terms.join(" ")],
  );
  const sections: Section[] = useMemo(() => groups.map((g) => ({ ...g, items: shown.filter((s) => s.group === g.id) })), [groups, shown]);
  const visible = sections.filter((g) => g.items.length > 0);

  // Mark the section in view in the side index. Only the label changes; nothing moves.
  useEffect(() => {
    const els = visible.map((g) => document.getElementById(g.id)).filter((e): e is HTMLElement => Boolean(e));
    if (!els.length || !("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver(
      (es) => { const top = es.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0]; if (top) setCurrent(top.target.id); },
      { rootMargin: "-140px 0px -55% 0px" },
    );
    els.forEach((e) => io.observe(e));
    return () => io.disconnect();
  }, [visible.map((g) => g.id).join()]); // eslint-disable-line react-hooks/exhaustive-deps

  const filtered = terms.length > 0;
  const reset = () => { setQ(""); field.current?.focus(); };

  return (
    <div className="sb">
      <div className="sb__bar">
        <div className="sb__find" role="search" aria-label="Filter skills">
          <svg className="sb__glass" viewBox="0 0 16 16" aria-hidden="true"><circle cx="7" cy="7" r="4.75" /><path d="m10.5 10.5 3.25 3.25" /></svg>
          <input
            ref={field}
            className="sb__input"
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Escape" && q) { e.preventDefault(); setQ(""); } }}
            placeholder={`Filter ${total} skills`}
            aria-label="Filter skills by name or job"
            aria-controls="sb-results"
            autoComplete="off"
            spellCheck={false}
            enterKeyHint="search"
          />
        </div>
      </div>

      <p className="sb__count" aria-live="polite" aria-atomic="true">
        {filtered ? <>{shown.length} of {total} skills match “{q.trim()}”</> : <span>{total} skills in one plugin, <span translate="no">{plugin.name} {plugin.version}</span></span>}
        {filtered && <button type="button" className="sb__clear" onClick={reset}>Clear</button>}
      </p>

      {visible.length > 0 && <nav className="sb__rail" aria-label="Groups">
        <ul>
          {visible.map((g) => (
            <li key={g.id}>
              <a href={`#${g.id}`} data-group={g.id} aria-current={current === g.id ? "true" : undefined}>
                <span>{g.title}</span><span className="sb__n">{g.items.length}</span>
              </a>
            </li>
          ))}
        </ul>
      </nav>}

      <div className="sb__body" id="sb-results">
        <div className="sb__groups">
          {visible.length === 0 && (
            <div className="sb__empty">
              <p>No skill matches “{q.trim()}”.</p>
              <p className="ink2">Try a job, like “animation” or “database”, or <button type="button" className="sb__clear" onClick={reset}>clear the filter</button>.</p>
            </div>
          )}
          {visible.map((g) => (
            <section key={g.id} id={g.id} className="sg" data-group={g.id} aria-labelledby={`${g.id}-h`}>
              <header className="sg__head">
                <div className="sg__title">
                  <h2 id={`${g.id}-h`}>{g.title}</h2>
                  <span className="sg__n">{g.items.length}{g.items.length !== g.count ? ` of ${g.count}` : ""} {g.count === 1 ? "skill" : "skills"}</span>
                </div>
                <p>{g.line}</p>
              </header>
              <ul className="sk-list">
                {g.items.map((s) => (
                  <li key={s.name} className="sk" data-group={s.group}>
                    <h3 className="sk__name"><Link className="stretch" href={`/skills/${s.name}`} translate="no">{s.name}</Link></h3>
                    <p className="sk__d">{s.line}</p>
                    <p className="sk__m">
                      {/* How it starts: typed-only skills name their command; the rest start automatically and can also be typed. */}
                      <span className="sk__start">{s.typed ? <>Type <code translate="no">{s.cmd}</code> to run</> : <>Starts automatically, or type <code translate="no">{s.cmd}</code></>}</span>
                    </p>
                    <span className="sk__star"><Star kind="skill" refId={s.name} title={s.name} /></span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
