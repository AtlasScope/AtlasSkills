import { NextResponse, type NextRequest } from "next/server";
import { sql } from "@/lib/db";
import { CHOICE_COOKIE, COOKIE_DAYS, ID_COOKIE, KEEP_MONTHS, cleanPath, decide, referrerHost } from "@/lib/visits";

export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const cookie = { path: "/", sameSite: "lax" as const, secure: process.env.NODE_ENV === "production", maxAge: COOKIE_DAYS * 86_400 };

// Abuse limits for this public write: VISIT_PER_MINUTE page views a minute per IP on each running instance, and
// VISIT_DAILY_CAP rows a UTC day across all instances (checked in the insert). Past either, views are dropped quietly.
const num = (v: string | undefined, d: number) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? Math.floor(n) : d; };
const hits = new Map<string, { n: number; reset: number }>();
function overIpLimit(req: NextRequest) {
  const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || req.headers.get("x-real-ip") || "unknown";
  const now = Date.now();
  let h = hits.get(ip);
  if (!h || h.reset <= now) { h = { n: 0, reset: now + 60_000 }; hits.set(ip, h); }
  if (hits.size > 5000) for (const [k, v] of hits) if (v.reset <= now) hits.delete(k);
  return ++h.n > num(process.env.VISIT_PER_MINUTE, 30);
}

// Page views count only on the production site, with its database. Previews and local servers answer but store nothing.
const recording = () => process.env.VERCEL_ENV === "production" && !!process.env.DATABASE_URL;

// { path, ref? } from the page beacon, { choice: "yes" | "no" } from the banner or "Do not track me".
// Answers 204, or { ask: true } when the banner should ask first. Never returns the id or anything stored.
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null) as { path?: unknown; ref?: unknown; choice?: unknown } | null;
  const noStore = { "cache-control": "no-store" };
  if (body?.choice === "no") {
    const res = new NextResponse(null, { status: 204, headers: noStore });
    res.cookies.set(CHOICE_COOKIE, "0", cookie);
    res.cookies.delete(ID_COOKIE);
    return res;
  }
  const yes = body?.choice === "yes";
  const country = req.headers.get("x-vercel-ip-country")?.toUpperCase() || null;
  const gpc = req.headers.get("sec-gpc") === "1";
  const decision = decide({ ua: req.headers.get("user-agent"), gpc, country, choice: yes ? "1" : req.cookies.get(CHOICE_COOKIE)?.value });
  const path = cleanPath(body?.path);

  if (decision === "ask") return NextResponse.json({ ask: recording() }, { headers: noStore });
  const res = new NextResponse(null, { status: 204, headers: noStore });
  if (yes) res.cookies.set(CHOICE_COOKIE, "1", cookie);
  if (decision === "skip") {
    if (gpc) res.cookies.delete(ID_COOKIE);
    return res;
  }
  if (!recording() || !path || overIpLimit(req)) return res;

  let id = req.cookies.get(ID_COOKIE)?.value;
  if (!id || !UUID.test(id)) {
    id = crypto.randomUUID();
    res.cookies.set(ID_COOKIE, id, { ...cookie, httpOnly: true });
  }
  try {
    const db = sql();
    await db`insert into page_views (visitor_id, path, country, referrer_host)
             select ${id}, ${path}, ${country && /^[A-Z]{2}$/.test(country) ? country : null}, ${referrerHost(body?.ref, req.headers.get("host"))}
             where (select count(*) from page_views where at >= date_trunc('day', now() at time zone 'UTC') at time zone 'UTC')
                   < ${num(process.env.VISIT_DAILY_CAP, 20_000)}`;
    // Keep 13 months: about one view in 500 clears older rows, so no scheduled job is needed.
    if (Math.random() < 0.002) await db.query(`delete from page_views where at < now() - interval '${KEEP_MONTHS} months'`);
  } catch (e) {
    console.error("api/visit", e);
  }
  return res;
}
