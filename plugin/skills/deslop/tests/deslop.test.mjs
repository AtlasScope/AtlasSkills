import { fileURLToPath } from "node:url";
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { createRequire } from "node:module";
import { pageScript } from "../scripts/inspect.mjs";
import { compare } from "../scripts/compare.mjs";

const base = process.env.MOTION_PLAYWRIGHT_DIR;
const require = createRequire(base ? resolve(base, "package.json") : import.meta.url);
let chromium;
try {
  ({ chromium } = require("playwright"));
} catch (error) {
  if (error.code !== "MODULE_NOT_FOUND" || base || process.env.KEEN_REQUIRE_BROWSER === "1") throw error;
}

test("refuse an unsupported file or a misleading comparison", () => {
  assert.throws(() => compare(), /Usage/);
  assert.throws(() => compare(fileURLToPath(import.meta.url), "unused", "Summary", "Old", "New"), /PNG/);
});

test("inspect the rendered state, keeping hover, press and keyboard focus distinct", {
  skip: chromium ? false : "Point MOTION_PLAYWRIGHT_DIR at a Playwright installation",
}, async t => {
  const browser = await chromium.launch({ headless: true });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.setContent(`<!doctype html><style>
    h2 {border-bottom:1px solid}
    button {border:1px solid transparent}
    button:hover {text-decoration:underline}
    button:focus-visible {outline:3px solid}
    button::after {content:"+"}
    </style><main><h2>Order 527</h2><p>Order   527</p><p hidden>Order 527</p>
    <button>Change</button><a href="#help">Help</a></main><hr>`);
  const probe = pageScript("main");
  const start = await page.evaluate(probe);
  assert.equal(start.repeated[0].count, 2);
  assert.equal(JSON.stringify(start).includes("527"), false);
  assert.equal(start.lineElements, 1);
  assert.deepEqual(start.lines[0].sides, ["Bottom"]);
  assert.equal(start.controlCount, 2);
  assert.equal(start.controls[0].decoration, "none");
  assert.deepEqual(start.controls[0].generated, ["::after"]);
  await page.hover("button");
  const hover = (await page.evaluate(probe)).controls[0];
  assert.equal(hover.decoration, "underline");
  assert.equal(hover.hover, true);
  assert.equal(hover.active, false);
  await page.mouse.move(0, 0);
  await page.keyboard.press("Tab");
  const focus = (await page.evaluate(probe)).controls[0];
  assert.equal(focus.focus, true);
  assert.equal(focus.active, false);
  await page.hover("button");
  await page.mouse.down();
  assert.equal((await page.evaluate(probe)).controls[0].active, true);
  await page.mouse.up();
  await assert.rejects(page.evaluate(pageScript("p")), /Expected one region/);
  await assert.rejects(page.evaluate(pageScript("#gone")), /found 0/);

  await page.locator("main p").first().evaluate(el => el.remove());
  assert.deepEqual((await page.evaluate(probe)).repeated, []);
});

test("compare the same area offline", {
  skip: chromium ? false : "Point MOTION_PLAYWRIGHT_DIR at a Playwright installation",
}, async t => {
  const dir = mkdtempSync(join(tmpdir(), "deslop-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const browser = await chromium.launch({ headless: true });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const a = join(dir, "a.png"), b = join(dir, "b.png");
  await page.setContent("<h2>Order</h2><p>Order</p>");
  await page.screenshot({ path: a });
  await page.locator("p").evaluate(el => el.remove());
  await page.screenshot({ path: b });
  const title = 'One <ScRiPt> tag & "details"';
  const html = compare(a, b, title, "Repeated heading", "One heading");
  assert.ok(html.includes('data-atlasscope="Deslop"'));
  await page.setContent(html);
  assert.equal(await page.locator("script").count(), 0);
  assert.equal(await page.locator("h1").innerText(), title);
  assert.deepEqual(await page.locator("img").evaluateAll(images => images.map(i => i.naturalWidth)), [390, 390]);
  for (const width of [320, 1440]) {
    await page.setViewportSize({ width, height: 820 });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
    await page.locator('label[for="before"]').click();
    assert.equal(await page.locator("figure:visible").count(), 1);
    assert.equal(await page.locator(".after").isVisible(), false);
    await page.keyboard.press("ArrowRight");
    assert.equal(await page.locator(".after").isVisible(), true);
    assert.equal(await page.locator(".before").isVisible(), false);
  }
  await page.screenshot({ path: b });
  assert.throws(() => compare(a, b, title, "A", "B"), /matching viewport/);
});
