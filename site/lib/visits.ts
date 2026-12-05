// Returning-visitor counting: what the browser beacon (components/Visits.tsx) and /api/visit agree on. No imports, so
// the unit test and the client can load it as is.
//
// Outside the EU, EEA, UK and Switzerland a random visitor id is set by default; there it waits for a yes on the
// banner. "Do not track me" in the footer, a no on the banner and Global Privacy Control all turn it off. Nothing else
// about the visitor is kept: see /privacy.

// The id cookie (HttpOnly, never read by page scripts) and the choice cookie ("1" allowed, "0" off), readable by the
// footer link so it can say tracking is off.
export const ID_COOKIE = "ak_vid";
export const CHOICE_COOKIE = "ak_track";
// Both cookies last 13 months from when they are set and are not extended; page views are kept as long.
export const COOKIE_DAYS = 395;
export const KEEP_MONTHS = 13;

// Where the id needs an opt-in: the EU 27 (with Åland and the French outermost regions, which have their own codes),
// the EEA's Iceland, Liechtenstein and Norway, the UK with Gibraltar and the Crown Dependencies, and Switzerland.
const CONSENT = new Set((
  "AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE " +
  "AX GF GP MQ RE YT MF IS LI NO GB GI GG JE IM CH"
).split(" "));

// No country means it is unknown, so ask, as in the EU.
export const needsConsent = (country: string | null) => !country || CONSENT.has(country);

// Crawlers, link previews, monitors, scripts and automated browsers.
const BOT = /bot|crawl|spider|slurp|archiver|scrap|fetch|preview|monitor|lighthouse|pagespeed|headless|phantom|puppeteer|playwright|selenium|webdriver|curl|wget|python|httpclient|okhttp|axios|node-fetch|go-http|java\//i;
export const isBot = (ua: string | null) => !ua || ua.length < 20 || BOT.test(ua);

export type Decision = "record" | "ask" | "skip";
export function decide(o: { ua: string | null; gpc: boolean; country: string | null; choice: string | undefined }): Decision {
  if (isBot(o.ua) || o.gpc || o.choice === "0") return "skip";
  if (needsConsent(o.country) && o.choice !== "1") return "ask";
  return "record";
}

// The stored path never has a query or fragment (they can hold what someone typed), and the stored referrer is only
// another site's host name.
export function cleanPath(raw: unknown): string | null {
  if (typeof raw !== "string" || !raw.startsWith("/") || raw.startsWith("//")) return null;
  const path = raw.split(/[?#]/)[0].slice(0, 300);
  return path || null;
}
export function referrerHost(raw: unknown, ownHost: string | null): string | null {
  if (typeof raw !== "string" || !raw) return null;
  try {
    const { protocol, hostname } = new URL(raw);
    if (protocol !== "http:" && protocol !== "https:") return null;
    const host = hostname.toLowerCase().replace(/^www\./, "").slice(0, 255);
    const own = (ownHost || "").toLowerCase().split(":")[0].replace(/^www\./, "");
    return host && host !== own ? host : null;
  } catch { return null; }
}
