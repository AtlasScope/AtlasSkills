import path from "node:path";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";

/** Chromium from the Playwright this machine has, or null. */
export async function findChromium() {
  // Look beside this file first, then in the folder the command was run from (the project root).
  const fromCwd = createRequire(path.join(process.cwd(), "x.js"));
  for (const name of ["@playwright/test", "playwright", "playwright-core"]) {
    try { const m = await import(name); if (m.chromium) return m.chromium; } catch { /* try the next place */ }
    try { const m = await import(pathToFileURL(fromCwd.resolve(name)).href); const c = m.chromium || m.default?.chromium; if (c) return c; } catch { /* try the next name */ }
  }
  return null;
}
