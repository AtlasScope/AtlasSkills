// Render-check the built board at desktop and phone, in both themes. Run it from the project's root folder,
// from where it is installed.
//   node <skill>/scripts/board-check.mjs <run folder>
// Clicks a choice on the first item (and on the second, with a comment, when there is one), presses Copy
// decisions, and saves board-<width>-<theme>.png in the run folder, plus board-<width>-<theme>-sides.png of the
// first item that shows two sides, if there is one.
// Pass = same item count everywhere, sideways false, broken 1 (the empty enlarge dialog image), no errors.
// Exits 1 when a run differs from that, and 3 when Playwright cannot be found.
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

const dir = process.argv[2] ? path.resolve(process.argv[2]) : path.dirname(fileURLToPath(import.meta.url));
async function playwright() {
  // Look beside this file first, then in the folder the command was run from (the project root).
  const fromCwd = createRequire(path.join(process.cwd(), "x.js"));
  for (const name of ["@playwright/test", "playwright", "playwright-core"]) {
    try { const m = await import(name); if (m.chromium) return m.chromium; } catch { /* try the next place */ }
    try { const m = await import(pathToFileURL(fromCwd.resolve(name)).href); const c = m.chromium || m.default?.chromium; if (c) return c; } catch { /* try the next name */ }
  }
  console.error("Playwright was not found beside this script or in the folder you ran it from, so the board was not checked. Open site/index.html in your own browser tool at phone and desktop width, in both themes, and say the scripted check did not run.");
  process.exit(3);
}
const chromium = await playwright();
const url = pathToFileURL(path.join(dir, "site", "index.html")).href;
const b = await chromium.launch();
const counts = new Set(); let bad = false;
try {
  for (const [w, h, phone] of [[1280, 1700, false], [390, 1900, true]]) {
    for (const scheme of ["light", "dark"]) {
      const c = await b.newContext({ viewport: { width: w, height: h }, isMobile: phone, hasTouch: phone, colorScheme: scheme });
      const p = await c.newPage(); const errs = [];
      p.on("console", (m) => { if (m.type() === "error") errs.push(m.text()); }); p.on("pageerror", (e) => errs.push(String(e)));
      await p.goto(url); await p.waitForTimeout(1500);
      await p.locator("#item-1 .choices button").first().click();
      if (await p.locator("#item-2").count()) {
        await p.locator("#item-2 .choices button").nth(1).click();
        await p.locator("#item-2 .linkbtn").click(); await p.locator("#note-2").fill("Test comment");
      }
      const info = await p.evaluate(() => ({ items: document.querySelectorAll(".item").length, sideways: document.documentElement.scrollWidth > innerWidth + 1, tally: document.getElementById("tally").textContent, broken: [...document.images].filter((i) => i.complete && !i.naturalWidth).length }));
      await p.locator("#copy").click(); const out = await p.locator("#outtext").inputValue();
      await p.evaluate(() => window.scrollTo(0, 0)); await p.waitForTimeout(300);
      await p.screenshot({ path: path.join(dir, `board-${w}-${scheme}.png`) });
      const sides = p.locator(".item:has(.sides)").first();
      if (await sides.count()) { await sides.scrollIntoViewIfNeeded(); await p.waitForTimeout(600); await sides.screenshot({ path: path.join(dir, `board-${w}-${scheme}-sides.png`) }); }
      console.log(w, scheme, JSON.stringify(info), errs.slice(0, 3), "\n" + out.split("\n").slice(0, 7).join("\n"));
      counts.add(info.items);
      if (info.sideways || info.broken !== 1 || errs.length || !info.items) bad = true;
      await c.close();
    }
  }
} finally { await b.close(); }
if (bad || counts.size !== 1) { console.error("FAILED: see the lines above. Pass is the same item count in all four, sideways false, broken 1 and no errors."); process.exit(1); }
console.log("PASSED: the same item count at both widths in both themes, no sideways scroll, no errors.");
