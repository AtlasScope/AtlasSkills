// The phone instrument: the pure helpers, then a page built to have every problem and one built to have none.
import test from "node:test";
import assert from "node:assert/strict";
import { usesPlainVh, fieldPurpose, pageScript } from "../scripts/phone.mjs";
import { browserSkip, launch } from "./browser.mjs";

test("plain vh at screen height is found; dvh, svh, small vh and calc fallbacks are not confused", () => {
  assert.equal(usesPlainVh("100vh"), true);
  assert.equal(usesPlainVh("calc(100vh - 64px)"), true);
  assert.equal(usesPlainVh("95vh"), true);
  assert.equal(usesPlainVh("100dvh"), false);
  assert.equal(usesPlainVh("100svh"), false);
  assert.equal(usesPlainVh("100lvh"), false);
  assert.equal(usesPlainVh("40vh"), false);
  assert.equal(usesPlainVh("100%"), false);
});

test("a field's purpose is read from the words around it", () => {
  assert.deepEqual(fieldPurpose("Email address"), { type: "email", autocomplete: "email" });
  assert.deepEqual(fieldPurpose("user_phone"), { type: "tel", autocomplete: "tel" });
  assert.deepEqual(fieldPurpose("Verification code"), { inputmode: "numeric", autocomplete: "one-time-code" });
  assert.deepEqual(fieldPurpose("Amount"), { inputmode: "decimal" });
  assert.equal(fieldPurpose("First name"), null);
});

const BAD = `<!doctype html><html><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, viewport-fit=cover">
<style>
  body { margin: 0 }
  .hero { height: 100vh }
  .ok { min-height: 100dvh }
  .gone { height: 100vh }
  @media (min-width: 5000px) { .tabbar { height: 100vh } }
  a:hover { color: red }
  @media (hover: hover) { button:hover { color: blue } }
  input { font-size: 14px }
  .tabbar { position: fixed; left: 0; right: 0; bottom: 0; height: 60px }
  .sheet { position: fixed; inset: 20% 0 0 0 }
  .sheet .list { height: 100px; overflow-y: auto }
</style></head><body>
<div class="hero ok"><a href="#">Link</a><button>Go</button></div>
<label>Email <input type="text" name="email"></label>
<label>Password <input type="password" name="pw"></label>
<label>Code <input type="text" name="otp" style="font-size:16px"></label>
<div class="tabbar">Tabs</div>
<div class="sheet"><div class="list"><div style="height:400px">Long</div></div></div>
</body></html>`;

const GOOD = `<!doctype html><html style="-webkit-text-size-adjust:100%;text-size-adjust:100%"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<link rel="manifest" href="data:application/json,{}"><meta name="theme-color" content="#fff">
<style>
  body { margin: 0 }
  .hero { height: 100vh; height: 100dvh }
  @media (hover: hover) { a:hover { color: red } }
  input { font-size: 16px }
  .tabbar { position: fixed; left: 0; right: 0; bottom: 0; height: 60px; padding-bottom: env(safe-area-inset-bottom) }
  .sheet { position: fixed; inset: 20% 0 0 0 }
  .sheet .list { height: 100px; overflow-y: auto; overscroll-behavior: contain }
</style></head><body>
<div class="hero"><a href="#">Link</a></div>
<label>Email <input type="email" name="email" autocomplete="email"></label>
<label>Password <input type="password" name="pw" autocomplete="current-password"></label>
<label>Code <input type="text" inputmode="numeric" name="otp" autocomplete="one-time-code"></label>
<div class="tabbar">Tabs</div>
<div class="sheet"><div class="list"><div style="height:400px">Long</div></div></div>
</body></html>`;

async function read(t, html) {
  const browser = await launch();
  t.after(() => browser.close());
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await page.setContent(html);
  return page.evaluate(pageScript());
}
const ids = (list) => list.map((p) => p.id).sort();

test("a page with every phone problem has each one named", { skip: browserSkip }, async (t) => {
  const got = await read(t, BAD);
  assert.equal(got.touch, true);
  assert.deepEqual(ids(got.problems), ["edges", "fieldZoom", "keyboards", "scrollLeak", "tallScreens", "zoom"]);
  const by = Object.fromEntries(got.problems.map((p) => [p.id, p]));
  assert.deepEqual(by.tallScreens.items.map((i) => i.selector), [".hero"], "the rule that matches nothing on the page is left out, and dvh is not flagged");
  assert.deepEqual(by.fieldZoom.items.map((i) => i.size), ["14px", "14px"]);
  assert.deepEqual(by.keyboards.items.map((i) => i.use), ['type="email"', 'inputmode="numeric"']);
  assert.equal(by.scrollLeak.items[0].area, "div.list");
  const notes = Object.fromEntries(got.notes.map((p) => [p.id, p]));
  assert.deepEqual(notes.stickyHover.items, ["a:hover"], "a hover rule inside (hover: hover) is fine");
  assert.equal(notes.autofill.count, 3);
  assert.deepEqual(got.homeScreen, { manifest: false, touchIcon: false, themeColour: false });
});

test("a page that handles the phone comes back with nothing to fix", { skip: browserSkip }, async (t) => {
  const got = await read(t, GOOD);
  assert.deepEqual(got.problems, []);
  assert.deepEqual(got.notes, []);
  assert.equal(got.usesSafeArea, true);
  assert.equal(got.homeScreen.manifest, true);
});

test("a page wider than the phone still reports the phone's width", { skip: browserSkip }, async (t) => {
  const got = await read(t, GOOD.replace("</body>", `<div style="width:700px;height:10px"></div></body>`));
  assert.equal(got.width, 390);
});
