import test from "node:test";
import assert from "node:assert/strict";
import { pageScript } from "../scripts/frame.mjs";
import { browserSkip, launch } from "./browser.mjs";

test("requires an explicit unit", () => assert.throws(() => pageScript([]), /selector/));

test("separates clipping, offscreen, missing, hidden and intercepted units", { skip: browserSkip }, async () => {
  const browser = await launch();
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 400 }, hasTouch: true });
    await page.setContent(`<!doctype html><style>
      body { margin:0 } main { height:90px; overflow:auto } article { height:60px }
      aside { position:fixed; inset:0 0 auto; height:50px }
      </style><main><article></article><article></article><article></article><article hidden></article></main>
      <footer style="margin-top:320px;height:80px"></footer><aside></aside>`);
    const script = pageScript(["article", "footer", "[id='missing']"]);
    const { groups: [rows, bottom, missing] } = await page.evaluate(script);
    assert.deepEqual(rows, { selector: "article", matched: 4, full: 1, partial: 1, outside: 1, noBox: 1,
      medianHeight: 60, first: { top: 0, left: 0, fraction: 1 }, hitMisses: [{ index: 0, missed: ["centre", "top", "left", "right"] }] });
    assert.equal(bottom.outside, 1);
    assert.equal(missing.matched, 0);
    assert.equal(missing.first, null);
    await page.locator("aside").evaluate(el => el.style.top = "52px");
    assert.deepEqual((await page.evaluate(script)).groups[0].hitMisses, [{ index: 0, missed: ["bottom"] }]);
    await page.setViewportSize({ width: 390, height: 500 });
    await page.locator("aside").evaluate(el => el.remove());
    const after = await page.evaluate(script);
    assert.equal(after.groups[1].full, 1);
    assert.deepEqual(after.groups[0].hitMisses, []);
    assert.equal((await page.evaluate(pageScript(["nav"]))).groups[0].matched, 0);
  } finally { await browser.close(); }
});

test("mobile overflow does not count rows below the screenshot or columns beyond its edge", { skip: browserSkip }, async t => {
  const browser = await launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  await page.setContent(`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1">
    <style>body{margin:0;width:948px;padding-top:694px}article{height:400px;width:360px}
    aside{position:absolute;top:0;left:350px;width:100px;height:40px}</style>
    <article></article><article></article><article></article><aside></aside>`);
  const { groups: [rows, column] } = await page.evaluate(pageScript(["article", "aside"]));
  assert.equal(rows.full, 0);
  assert.equal(rows.partial, 1);
  assert.equal(rows.outside, 2);
  assert.ok(Math.abs(rows.first.fraction - 150 / 400) < 0.001);
  assert.ok(Math.abs(column.first.fraction - 0.4) < 0.001);
});

test("a fully visible image box can crop a panorama or a portrait", { skip: browserSkip }, async t => {
  const browser = await launch();
  t.after(() => browser.close());
  const page = await browser.newPage();
  await page.setContent(`<!doctype html><style>img{object-fit:cover;box-sizing:border-box;width:110px;height:110px;padding:4px;border:1px solid}
    img:first-child{width:210px}</style>
    <img src="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='100' height='100'/>">
    <img src="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='200' height='100'/>">
    <img><img style="object-fit:contain">`);
  const { groups: [art] } = await page.evaluate(pageScript(["img"]));
  assert.equal(art.full, 4);
  assert.deepEqual(art.coverImages.map(x => [x.index, x.widthShare, x.heightShare]),
    [[0, 1, 0.5], [1, 0.5, 1], [2, null, null]]);
});
