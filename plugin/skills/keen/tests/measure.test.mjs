import test from "node:test";
import assert from "node:assert/strict";
import { contrast, luminance, needed, over, pageScript } from "../scripts/measure.mjs";
import { browserSkip, launch } from "./browser.mjs";

test("black on white is 21 to 1 and a colour against itself is 1 to 1", () => {
  assert.equal(Math.round(contrast([0, 0, 0], [255, 255, 255])), 21);
  assert.equal(contrast([120, 120, 120], [120, 120, 120]), 1);
  assert.equal(contrast([0, 0, 0], [255, 255, 255]), contrast([255, 255, 255], [0, 0, 0]));
});

test("the grey that just passes on white passes, and the next lighter one fails", () => {
  // #767676 on white is the well-known lightest grey that reaches 4.5 to 1.
  assert.ok(contrast([118, 118, 118], [255, 255, 255]) >= 4.5);
  assert.ok(contrast([119, 119, 119], [255, 255, 255]) < 4.5);
});

test("luminance runs from 0 for black to 1 for white", () => {
  assert.equal(luminance([0, 0, 0]), 0);
  assert.ok(Math.abs(luminance([255, 255, 255]) - 1) < 1e-9);
});

test("a half-clear black over white is mid grey", () => {
  assert.deepEqual(over([0, 0, 0, 0.5], [255, 255, 255]), [127.5, 127.5, 127.5]);
  assert.deepEqual(over([10, 20, 30, 1], [255, 255, 255]), [10, 20, 30]);
});

test("large text needs 3 to 1 and everything else 4.5 to 1", () => {
  assert.equal(needed(16, 400), 4.5);
  assert.equal(needed(24, 400), 3);
  assert.equal(needed(19, 700), 3);
  assert.equal(needed(19, 400), 4.5);
  assert.equal(needed(18, 700), 4.5);
});

test("the page script is one expression that parses and carries its own maths", () => {
  const script = pageScript();
  assert.doesNotThrow(() => new Function(`return ${script.replace(/\}\)\(\)\s*$/, "})")}`));
  for (const name of ["function luminance", "function contrast", "function over", "function needed", "function measurePage"]) assert.ok(script.includes(name), name);
});

// A phone browser widens its window to fit a page that is too wide, so the window's own width cannot be
// the yardstick: measured that way, a page that scrolls sideways on every phone reports none.
test("in a touch browser at phone size, a page wider than the screen is reported as scrolling sideways", { skip: browserSkip }, async (t) => {
  const browser = await launch();
  t.after(() => browser.close());
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await page.setContent(`<!doctype html><html lang="en"><meta name="viewport" content="width=device-width, initial-scale=1"><body style="margin:0"><h1>Wide</h1><div style="width:600px;height:20px;background:#024"></div>`);
  const got = await page.evaluate(pageScript());
  assert.equal(got.touch, true);
  assert.equal(got.width, 390, "the screen's width, not the widened window's");
  assert.equal(got.sidewaysScroll, 210);
});
