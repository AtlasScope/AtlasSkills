// Capture one page of a running site. Run it from the project's root folder, from where it is installed: it
// loads Playwright from the folder the command is run in and writes into the run folder's shots/.
//   node <skill>/scripts/shot.mjs --run <run folder> --base http://localhost:3000 --path /pricing --width 390 --out a-pricing-390
//     [--full] [--scroll 1200] [--click "text=Pricing"] [--hover "css"] [--wait 1500] [--height 900]
//     [--clip x,y,w,h (viewport pixels, after any scroll)] [--scheme light|dark]
// Writes <run folder>/shots/<out>.png (viewport; --full for the whole page, capped at 6000px tall) and prints the
// page title, final URL, h1, console errors, failed requests and whether the page scrolls sideways.
// Width under 700 is captured as a touch phone. --base defaults to http://localhost:3000, --scheme to light
// and --run to the folder this file is in.
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
async function playwright() {
  // Look beside this file first, then in the folder the command was run from (the project root).
  const fromCwd = createRequire(path.join(process.cwd(), "x.js"));
  for (const name of ["@playwright/test", "playwright", "playwright-core"]) {
    try { const m = await import(name); if (m.chromium) return m.chromium; } catch { /* try the next place */ }
    try { const m = await import(pathToFileURL(fromCwd.resolve(name)).href); const c = m.chromium || m.default?.chromium; if (c) return c; } catch { /* try the next name */ }
  }
  console.error("Playwright was not found beside this script or in the folder you ran it from. Run it from the root of a project that has Playwright installed. Do not install it for this; capture with your own browser tool instead.");
  process.exit(3);
}
const chromium = await playwright();
const a = process.argv; const g = (n, d) => { const i = a.indexOf(`--${n}`); return i >= 0 ? a[i + 1] : d; };
const RUN = path.resolve(g("run", HERE));
const width = Number(g("width", "1440")); const phone = width < 700;
const height = Number(g("height", phone ? "844" : "900"));
const browser = await chromium.launch();
try {
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: phone ? 2 : 1, isMobile: phone, hasTouch: phone, colorScheme: g("scheme", "light") });
  const page = await ctx.newPage(); const errs = []; const failed = [];
  page.on("console", (m) => { if (m.type() === "error") errs.push(m.text().slice(0, 200)); });
  page.on("response", (r) => { if (r.status() >= 400) failed.push(`${r.status()} ${r.url().slice(0, 140)}`); });
  const t0 = Date.now();
  // Git Bash rewrites a leading "/" argument into its install folder; undo that.
  const route = g("path", "/").replace(/^[A-Za-z]:[\\/]Program Files[\\/]Git/, "") || "/";
  await page.goto(`${g("base", "http://localhost:3000")}${route}`, { waitUntil: "domcontentloaded", timeout: 120000 });
  await page.waitForLoadState("networkidle", { timeout: 20000 }).catch(() => {});
  const click = g("click"); if (click) { await page.locator(click).first().click({ timeout: 8000 }).catch((e) => console.log("CLICK FAILED", e.message.split("\n")[0])); }
  const hover = g("hover"); if (hover) { await page.locator(hover).first().hover({ timeout: 8000 }).catch((e) => console.log("HOVER FAILED", e.message.split("\n")[0])); }
  const scroll = g("scroll"); if (scroll) await page.evaluate((y) => window.scrollTo(0, Number(y)), scroll);
  await page.waitForTimeout(Number(g("wait", "1200")));
  const info = await page.evaluate(() => ({ title: document.title, h: document.documentElement.scrollHeight, sideways: document.documentElement.scrollWidth > innerWidth + 1, h1: document.querySelector("h1")?.innerText }));
  fs.mkdirSync(path.join(RUN, "shots"), { recursive: true });
  const out = path.join(RUN, "shots", `${path.basename(g("out", "shot"))}.png`);
  if (a.includes("--full")) await page.screenshot({ path: out, fullPage: false, clip: { x: 0, y: 0, width, height: Math.min(info.h, 6000) } }).catch(async () => page.screenshot({ path: out, fullPage: true }));
  else if (g("clip")) { const [x, y, w, h] = g("clip").split(",").map(Number); await page.screenshot({ path: out, clip: { x, y, width: w, height: h } }); }
  else await page.screenshot({ path: out });
  console.log(JSON.stringify({ url: page.url(), ms: Date.now() - t0, ...info, consoleErrors: errs.slice(0, 5), failed: failed.slice(0, 5), out }, null, 1));
} finally { await browser.close(); }
