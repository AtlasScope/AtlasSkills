// Exercise the compiled page with touch and keyboard input. No running project or live agent is required.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { compile } from "../scripts/lib/build.mjs";

const base = process.env.MOTION_PLAYWRIGHT_DIR;
const require = createRequire(base ? resolve(base, "package.json") : import.meta.url);
let chromium;
try {
  ({ chromium } = require("playwright"));
} catch (error) {
  if (error.code !== "MODULE_NOT_FOUND" || base || process.env.KEEN_REQUIRE_BROWSER === "1") throw error;
}

test("the preview, adjustments and proposal stay reachable in a narrow Studio", {
  skip: chromium ? false : "Point MOTION_PLAYWRIGHT_DIR at a Playwright installation",
}, async t => {
  const browser = await chromium.launch({ headless: true });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 320, height: 568 }, hasTouch: true });
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("console", message => { if (message.type() === "error") errors.push(message.text()); });
  const html = compile({ modules: ["button", "inputs", "cards", "motion"] });
  await page.route("http://studio.test/**", route => route.fulfill({ contentType: "text/html", body: html }));
  await page.goto("http://studio.test/#button");
  const el = selector => page.locator(selector);
  const tap = selector => el(selector).tap();
  const fits = async () => {
    const clipped = await page.evaluate(() =>
      [...document.querySelectorAll(".bar,.hacts,.nav,#steps,.vpop,.swp,#panel,#board,.pfoot")].filter(node => {
        const box = node.getBoundingClientRect();
        return box.width && (box.left < -1 || box.right > innerWidth + 1 || box.bottom > innerHeight + 1 ||
          node.scrollWidth > node.clientWidth + 1);
      }).map(node => node.id || node.className));
    assert.deepEqual(clipped, []);
  };

  await el(".look").first().waitFor();
  await page.evaluate(() => document.fonts.ready);
  for (const [width, height] of [[1440, 900], [844, 390], [560, 690], [390, 844], [320, 568]]) {
    await page.setViewportSize({ width, height });
    await fits();
    const stage = await el("#stage").boundingBox();
    const choices = await el("#panel").boundingBox();
    assert.ok(stage.height > 160 && choices.height > 160);
    if (width < 600) {
      assert.ok(choices.y >= stage.y + stage.height);
      await tap("#fold");
      assert.equal(await el("#panel").isVisible(), false);
      assert.ok((await el("#stage").boundingBox()).height > stage.height);
      await tap("#fold");
    } else assert.ok(choices.x >= stage.x + stage.width);
  }

  const look = el(".look").nth(1);
  await look.tap();
  await tap("#undo");
  assert.equal(await el('[data-look="@base"]').getAttribute("aria-pressed"), "true");
  await tap("#redo");
  assert.equal(await look.getAttribute("aria-pressed"), "true");
  await tap("#pin");
  await tap("#msgx");
  await tap('[data-act="next"]');
  assert.equal(await el("#category").inputValue(), "shape");
  await el("#category").selectOption("material");
  await page.keyboard.press("Tab");
  await el(".tile").first().focus();
  assert.ok(await el(".tile .td").first().isVisible());
  await el("#category").selectOption("interact");
  await el("#category").selectOption("@ask");
  assert.equal(await page.evaluate(() => document.activeElement.id), "ask");
  assert.equal(await el("#category").inputValue(), "interact");
  await fits();

  await tap("#vmenu summary");
  await tap("#statesbtn");
  assert.ok((await el("#board .cmp").first().boundingBox()).height > 150);
  await tap('#modes [data-mode="context"]');
  await tap("#vmenu summary");
  await fits();
  await tap('[data-dev="computer"]');
  await page.keyboard.press("Escape");
  assert.equal(await el(".vpop").isVisible(), false);
  await tap('#modes [data-mode="compare"]');
  assert.equal(await el("#board .cmp").count(), 2);
  await fits();
  await tap("#review");
  await tap('[data-scope="button|one"]');
  await fits();
  assert.match(await el(".spec").textContent(), /Only this one/);
  await el("[data-goctl]").first().tap();
  assert.ok(await el("#category").isVisible());
  assert.equal(await el('#modes [data-mode="alone"]').getAttribute("aria-checked"), "true");

  await tap(".swt");
  await fits();
  assert.ok(await el("#addmod").isVisible());
  await tap('[data-mod="cards"]');
  assert.equal(await el('.look[aria-pressed="true"]').count(), 1);
  await tap(".swt");
  await tap('[data-mod="button"]');
  await tap("#review");
  await page.reload();
  await el('[data-scope="button|one"][aria-pressed="true"]').waitFor();
  await fits();
  await page.goto("http://studio.test/#motion/spring");
  await el(".na").waitFor();
  assert.equal(await el("#category").inputValue(), "spring");
  await el("#category").selectOption("looks");
  assert.ok(await el(".look").first().isVisible());
  assert.deepEqual(errors, []);
});

test("Palette keeps its clickable looks, colour families and shades when used on its own", {
  skip: chromium ? false : "Point MOTION_PLAYWRIGHT_DIR at a Playwright installation",
}, async t => {
  const browser = await chromium.launch({ headless: true });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 464, height: 648 }, hasTouch: true });
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  const html = compile({ modules: ["palette"] });
  await page.route("http://studio.test/**", route => route.fulfill({ contentType: "text/html", body: html }));
  await page.goto("http://studio.test/");
  await page.locator('[data-look="sky"]').tap();
  assert.equal(await page.locator('[data-look="sky"]').getAttribute("aria-pressed"), "true");
  await page.selectOption("#category", "roles");
  await page.locator(".pl-rbtn").first().tap();
  await page.locator(".pl-fam").nth(1).tap();
  const shade = page.locator(".pl-shade").nth(2);
  const colour = await shade.getAttribute("data-val");
  await shade.tap();
  assert.equal(await page.locator(".pl-rrow.open code").innerText(), colour);
  assert.deepEqual(errors, []);
});
