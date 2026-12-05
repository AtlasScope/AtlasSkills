"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { CHOICE_COOKIE } from "@/lib/visits";

// The page-view beacon and, where the law asks for one first, the opt-in banner. /api/visit decides; see lib/visits.ts.
const OFF_EVENT = "agent-kit:tracking-off";

function choice() {
  if (typeof document === "undefined") return undefined;
  return document.cookie.split("; ").find((c) => c.startsWith(`${CHOICE_COOKIE}=`))?.slice(CHOICE_COOKIE.length + 1);
}
function signalledOff() {
  const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
  return nav.globalPrivacyControl === true || nav.webdriver === true || choice() === "0";
}
// Turns tracking off in this browser at once (the server also sets this cookie), so no further beacon goes out
// even if the request below fails; the server call then removes the id cookie.
function turnOff() {
  document.cookie = `${CHOICE_COOKIE}=0; path=/; max-age=${395 * 86_400}; samesite=lax${location.protocol === "https:" ? "; secure" : ""}`;
  send({ choice: "no" }).catch(() => {});
  window.dispatchEvent(new Event(OFF_EVENT));
}
// One beacon at a time, so a new visitor's first answer sets the id cookie before the next page view is sent.
let queue: Promise<unknown> = Promise.resolve();
function send(body: object) {
  return fetch("/api/visit", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), keepalive: true, credentials: "same-origin" });
}

export function Visits() {
  const path = usePathname();
  const [ask, setAsk] = useState(false);
  const first = useRef(true);
  const asked = useRef<{ path: string; ref: string } | null>(null);

  useEffect(() => {
    const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
    // A browser that turns Global Privacy Control on after a visit still holds an id: remove it once.
    if (nav.globalPrivacyControl === true && choice() !== "0") return turnOff();
    if (signalledOff()) return;
    // The outside referrer belongs to the page the visit arrived on; later pages are in-site navigation.
    const ref = first.current ? document.referrer : "";
    first.current = false;
    queue = queue
      .then(() => (signalledOff() ? null : send({ path, ref })))
      .then((r) => (r && r.status === 200 ? r.json() : null))
      .then((d) => { asked.current = d?.ask ? { path, ref } : null; setAsk(!!d?.ask); })
      .catch(() => {});
  }, [path]);

  useEffect(() => {
    const off = () => setAsk(false);
    window.addEventListener(OFF_EVENT, off);
    return () => window.removeEventListener(OFF_EVENT, off);
  }, []);

  if (!ask) return null;
  const answer = (yes: boolean) => {
    setAsk(false);
    if (yes) send({ choice: "yes", ...asked.current }).catch(() => {});
    else turnOff();
  };
  return (
    <section className="consent" aria-label="Counting return visits">
      <p>
        May we keep a random id in this browser to count return visits? It holds nothing about you, and is never sold or shared.{" "}
        <Link href="/privacy#visits">Privacy</Link>
      </p>
      <div className="consent__actions">
        <button type="button" className="btn btn--sm" onClick={() => answer(true)}>Allow</button>
        <button type="button" className="btn btn--sm" onClick={() => answer(false)}>Don’t allow</button>
      </div>
    </section>
  );
}

// "Do not track me": turns the id off in this browser and removes it. Shows plainly once it is off.
export function DoNotTrack({ className = "dnt" }: { className?: string }) {
  const [off, setOff] = useState(false);
  useEffect(() => {
    if (signalledOff()) setOff(true);
    const on = () => setOff(true);
    window.addEventListener(OFF_EVENT, on);
    return () => window.removeEventListener(OFF_EVENT, on);
  }, []);
  if (off) return <span className="dnt">Not tracked</span>;
  return (
    <button type="button" className={className} onClick={turnOff}>Do not track me</button>
  );
}
