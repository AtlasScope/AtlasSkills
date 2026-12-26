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

// A skip link waits off screen until it is focused. It is not a tap target on a desktop page, but it is
// still a control with a name.
test("a skip link that is hidden until focus is not listed as too small, and still counts as a control", { skip: browserSkip }, async (t) => {
  const browser = await launch();
  t.after(() => browser.close());
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
  await page.setContent(`<!doctype html><html lang="en"><body style="margin:0">
    <a href="#main" style="position:absolute;left:-9999px;top:0;font-size:12px">Skip to content</a>
    <a href="#nav" style="position:absolute;top:-60px;left:0;font-size:12px">Skip to menu</a>
    <a href="#end" style="position:absolute;clip:rect(0,0,0,0);width:90px;height:16px;overflow:hidden">Skip to footer</a>
    <a href="#icon" style="position:absolute;left:-9999px;width:30px;height:30px"><svg width="10" height="10"></svg></a>
    <main id="main" style="padding:80px"><button style="width:30px;height:30px;font-size:11px">Add</button></main>`);
  const got = await page.evaluate(pageScript());
  const small = got.controls.under44.first.map((c) => c.text);
  assert.deepEqual(small, ["Add"], "only the visible button is a small target");
  assert.equal(got.controls.count, 5, "hidden links are still controls");
  assert.equal(got.controls.unnamed.count, 1, "an unnamed hidden link is still reported as unnamed");
});

test("a gradient clipped to text needs visual inspection while a background gradient still gets checked", { skip: browserSkip }, async t => {
  const browser = await launch();
  t.after(() => browser.close());
  const page = await browser.newPage();
  await page.setContent(`<!doctype html><style>body{background:black}h1,p{background:linear-gradient(white,#eee);color:white}
    h1{background-clip:text;-webkit-text-fill-color:transparent}</style>
    <h1>Painted title</h1><p>Low contrast</p>`);
  const { text } = await page.evaluate(pageScript());
  assert.equal(text.overPictureNotMeasured.first[0].text, "Painted title");
  assert.equal(text.lowContrast.count, 1);
  assert.equal(text.lowContrast.first[0].text, "Low contrast");
});

test("text faded by its own opacity or a parent's is measured as it looks", { skip: browserSkip }, async (t) => {
  const browser = await launch();
  t.after(() => browser.close());
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
  const ratios = async (body) => {
    await page.setContent(`<!doctype html><html lang="en"><body style="margin:0;background:#fff;color:#000;font:16px sans-serif">${body}`);
    const got = await page.evaluate(pageScript());
    assert.equal(got.text.overPictureNotMeasured.count, 0);
    return Object.fromEntries(got.text.lowContrast.first.map((f) => [f.text, f.ratio]));
  };
  const grey = Math.round(contrast([178.5, 178.5, 178.5], [255, 255, 255]) * 100) / 100; // black at 30% on white
  assert.deepEqual(await ratios('<p style="opacity:.3">Own</p><div style="opacity:.5"><p style="opacity:.6">Nested</p></div><p style="opacity:.9">Fine</p>'), { Own: grey, Nested: grey });
  // A faded card fades its fill with its words: black on white at half strength over black is black on mid grey.
  assert.deepEqual(await ratios('<div style="background:#000"><div style="opacity:.5;background:#fff"><p>Card</p></div></div>'), {});
  assert.deepEqual(await ratios('<div style="background:#000"><div style="opacity:.3;background:#fff"><p>Dim</p></div></div>'), { Dim: Math.round(contrast([0, 0, 0], [76.5, 76.5, 76.5]) * 100) / 100 });
  // Not yet faded in, and an inactive control.
  assert.deepEqual(await ratios('<div style="opacity:0"><p>Waiting</p></div><button disabled style="opacity:.3;color:#000;background:#fff">Off</button>'), {});
  // A layer behind the words that is not showing does not count.
  assert.deepEqual(await ratios('<div style="position:relative"><div style="position:absolute;inset:0;background:#000;opacity:0"></div><p style="position:relative">Over</p></div>'), {});
  // Nor does a tooltip or placeholder made by the stylesheet that has not come in yet.
  assert.deepEqual(await ratios('<style>a::after{content:"Copy link";opacity:0}input::placeholder{opacity:0}</style><a href="/x">Share</a><input placeholder="Email" aria-label="Email">'), {});
});
