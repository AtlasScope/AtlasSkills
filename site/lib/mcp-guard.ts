import "server-only";
import { get } from "@vercel/edge-config";
import { sql } from "./db";

// Limits for the public MCP server (ADR 0003). The per-visitor limit that matters is the Vercel
// Firewall rate-limit rule on /mcp; everything here works without it.
//   off switch   Edge Config item `mcp_enabled: false` (instant, no redeploy) or MCP_ENABLED=false
//   per-IP       MCP_PER_MINUTE calls a minute per visitor, per running instance (backstop)
//   daily cap    MCP_DAILY_CAP calls a UTC day across all instances, counted in Neon
//   alerts       at 50%, 80% and 100% of the cap, with a legacy webhook fallback

const num = (v: string | undefined, d: number) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? Math.floor(n) : d; };

function rpcError(status: number, message: string, headers: Record<string, string> = {}) {
  return new Response(JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32000, message } }), {
    status, headers: { "content-type": "application/json", "cache-control": "no-store", ...headers },
  });
}

// consistentRead skips the copy of Edge Config the platform keeps next to the function and reads
// the live value, so flipping the switch takes effect without a redeploy. The 10s cache below
// keeps this to one read per instance every 10 seconds.
let switchCache: { on: boolean; at: number } | null = null;
// Where the last on/off answer came from, sent as the x-mcp-switch header so a stuck switch can
// be diagnosed from outside: env, no-edge-config, edge-config, edge-config-missing-key or
// edge-config-error. It holds no secrets.
let source = "unknown";
export const switchSource = () => source;
async function enabled() {
  if (process.env.MCP_ENABLED === "false") { source = "env"; return false; }
  if (!process.env.EDGE_CONFIG) { source = "no-edge-config"; return true; }
  if (switchCache && Date.now() - switchCache.at < 10_000) return switchCache.on;
  let on = true;
  try {
    const value = await get("mcp_enabled", { consistentRead: true });
    source = value === undefined ? "edge-config-missing-key" : "edge-config";
    on = value !== false;
  } catch (e) { source = "edge-config-error"; console.error("mcp: Edge Config read failed, staying on", e); }
  switchCache = { on, at: Date.now() };
  return on;
}

const hits = new Map<string, { n: number; reset: number }>();
function ipOf(req: Request) {
  return (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || req.headers.get("x-real-ip") || "unknown";
}
function overIpLimit(req: Request) {
  const limit = num(process.env.MCP_PER_MINUTE, 60);
  const now = Date.now(), ip = ipOf(req);
  let h = hits.get(ip);
  if (!h || h.reset <= now) { h = { n: 0, reset: now + 60_000 }; hits.set(ip, h); }
  h.n++;
  if (hits.size > 5000) for (const [k, v] of hits) if (v.reset <= now) hits.delete(k);
  return h.n > limit ? Math.ceil((h.reset - now) / 1000) : 0;
}

async function alert(percentage: 50 | 80 | 100, calls: number, cap: number) {
  const text = `AtlasSkills MCP reached ${percentage}% of its daily cap (${calls}/${cap} calls today, UTC).`;
  console.warn(`mcp: ${text}`);
  const destination = percentage === 50 ? process.env.MCP_BACKGROUND_WEBHOOK : process.env.MCP_INBOX_WEBHOOK;
  const url = destination || process.env.MCP_ALERT_WEBHOOK;
  if (!url) return;

  const impact = {
    50: "Half the daily allowance remains. No action needed.",
    80: "Less than a quarter of the daily allowance remains. Check current demand and whether the cap is appropriate.",
    100: "Further calls will be rejected until 00:00 UTC. Check current demand and decide whether to adjust the cap.",
  }[percentage];
  const message = `${text} ${impact}\nhttps://github.com/AtlasScope/atlasskills/tree/main/site#mcp-server-limits`;
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ text: message, content: message }),
      redirect: "error",
      signal: AbortSignal.timeout(2000),
    });
    if (!response.ok) console.error(`mcp: alert webhook rejected ${percentage}% delivery (HTTP ${response.status})`);
  } catch {
    console.error(`mcp: alert webhook failed for ${percentage}% threshold`);
  }
}

async function overDailyCap() {
  if (!process.env.DATABASE_URL) return false;
  const cap = num(process.env.MCP_DAILY_CAP, 20000);
  let calls: number;
  try {
    const rows = await sql()`insert into mcp_usage (day, calls) values (current_date, 1)
      on conflict (day) do update set calls = mcp_usage.calls + 1 returning calls`;
    calls = Number(rows[0].calls);
  } catch (e) { console.error("mcp: usage count failed, letting the call through", e); return false; }
  for (const percentage of [50, 80, 100] as const) {
    if (calls === Math.ceil(cap * (percentage / 100))) await alert(percentage, calls, cap);
  }
  return calls > cap;
}

// Returns an error Response to send instead of handling the call, or null to go ahead.
export async function guard(req: Request): Promise<Response | null> {
  if (!(await enabled())) return rpcError(503, "The AtlasSkills MCP server is paused. The website still works.", { "retry-after": "3600" });
  if (req.method !== "POST") return null;
  const wait = overIpLimit(req);
  if (wait) return rpcError(429, "Too many calls from this address. Try again in a minute.", { "retry-after": String(wait) });
  if (await overDailyCap()) return rpcError(429, "Daily limit reached, back at 00:00 UTC.", { "retry-after": "3600" });
  return null;
}
