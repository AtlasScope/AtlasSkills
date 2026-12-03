// The stress instrument on a real page: each kind of failure is built on purpose and must be named, and a
// layout that holds must come back clean.
import test from "node:test";
import assert from "node:assert/strict";
import { CASES, pageScript } from "../scripts/stress.mjs";
import { browserSkip, launch } from "./browser.mjs";

const PAGE = `<!doctype html><meta charset="utf-8"><style>
  body { margin: 0; font: 16px/1.4 sans-serif; width: 390px }
  .row { display: flex; gap: 8px; width: 300px }
  #cut { width: 120px; height: 22px; overflow: hidden; white-space: nowrap }
  #dots { display: block; width: 120px; overflow: hidden; white-space: nowrap; text-overflow: ellipsis }
  #spill { width: 120px; white-space: nowrap; border: 1px solid }
  #wraps { width: 120px; overflow-wrap: anywhere }
  #fixed { width: 80px; flex: none; white-space: nowrap }
  #scroller { width: 120px; overflow: auto; white-space: nowrap }
  #price { width: 200px }
</style>
<div id="cut">Ada</div>
<a id="dots" href="/x">Grace</a>
<div id="spill">Linus</div>
<div id="wraps">Margaret</div>
<div class="row"><span id="fixed">Name</span><span id="next">Email</span></div>
<div id="scroller">Table</div>
<div id="price">Total 42 items</div>
<p id="long">${"This paragraph is body copy and is much longer than eighty characters, so the instrument leaves it alone. ".repeat(2)}</p>
<script>document.title = "t"</script>`;

async function open(t) {
  const browser = await launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.setContent(PAGE);
  return page;
}
const boxes = (list) => list.items.map((i) => i.box).sort();

test("the script names every case and refuses an unknown one", () => {
  assert.deepEqual(CASES, ["long", "unbroken", "short", "scripts", "numbers"]);
  for (const c of [...CASES, "restore"]) assert.doesNotThrow(() => new Function(`return ${pageScript(c)}`));
});

test("an unbreakable word is reported where it is cut, where it spills and where it runs into a neighbour", { skip: browserSkip }, async (t) => {
  const page = await open(t);
  const got = await page.evaluate(pageScript("unbroken"));
  assert.equal(got.case, "unbroken");
  assert.equal(got.swapped, 8, "eight short pieces of text; the long paragraph is left alone");
  assert.deepEqual(boxes(got.cutOff), ["div#cut"]);
  assert.ok(boxes(got.spills).includes("div#spill") && boxes(got.spills).includes("span#fixed"));
  assert.equal(boxes(got.spills).includes("div#wraps"), false, "text that wraps holds");
  assert.equal(boxes(got.spills).includes("div#scroller"), false, "a box that scrolls on purpose holds");
  assert.equal(got.shortened.count, 1);
  assert.equal(got.shortened.withoutAWayToReadTheRest, 0, "a shortened link still leads to the full value");
  assert.equal(got.sidewaysScroll.screenWidth, 390);
  assert.ok(got.sidewaysScroll.pageWidth > 390);
  assert.equal(got.holds, false);
  assert.equal(await page.locator("#long").innerText().then((x) => x.startsWith("This paragraph")), true);
});

test("restore puts every word back, and a second case starts from the original words", { skip: browserSkip }, async (t) => {
  const page = await open(t);
  await page.evaluate(pageScript("long"));
  assert.notEqual(await page.locator("#cut").innerText(), "Ada");
  const numbers = await page.evaluate(pageScript("numbers"));
  assert.equal(numbers.swapped, 1, "only the text with a number in it changes");
  assert.equal(await page.locator("#price").innerText(), "Total 9,876,543,210.99 items");
  assert.equal(await page.locator("#cut").innerText(), "Ada", "the earlier case was undone first");
  assert.deepEqual(await page.evaluate(pageScript("restore")), { restored: 1 });
  assert.equal(await page.locator("#price").innerText(), "Total 42 items");
});

test("a single character holds everywhere, and a selector limits the swap", { skip: browserSkip }, async (t) => {
  const page = await open(t);
  const short = await page.evaluate(pageScript("short"));
  assert.equal(short.holds, true);
  assert.equal(short.cutOff.count + short.spills.count + short.overlaps.count, 0);
  const scoped = await page.evaluate(pageScript("scripts", "#wraps"));
  assert.equal(scoped.swapped, 1);
  assert.equal(scoped.holds, true);
  assert.equal(await page.locator("#cut").innerText(), "Ada");
  assert.match((await page.evaluate(pageScript("long", "#nothing"))).error, /Nothing on the page matches/);
});

test("a selector cannot break out of the script, and an unknown case is refused", async () => {
  const { pageScript } = await import("../scripts/stress.mjs");
  const script = pageScript("long", '</script>"); alert(1); ("');
  assert.ok(!script.includes("</script>"));
  assert.ok(script.includes("\\u003c\\u002fscript\\u003e"));
  assert.throws(() => pageScript("long\"); alert(1)", null));
});
