// Skills browsing against a production build, at desktop and phone sizes.
//   npm run build && npm run smoke
// Set SMOKE_URL to test a running site instead of starting `next start` here.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { smokeTarget } from "./run.mjs";
import { createRequire } from "node:module";
import { chromium } from "playwright";

const require = createRequire(import.meta.url);
const data = require("../../content/generated.json");
let target, base, browser;

const SIZES = [
  { name: "desktop", viewport: { width: 1440, height: 900 } },
  { name: "phone", viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
];

before(async () => {
  target = await smokeTarget();
  base = target.url;
  browser = await chromium.launch();
});

after(async () => {
  try { await browser?.close(); } finally { await target?.close(); }
});

async function open(size, path) {
  const ctx = await browser.newContext({ ...size, permissions: ["clipboard-read", "clipboard-write"] });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const res = await page.goto(base + path, { waitUntil: "networkidle" });
  assert.equal(res.status(), 200, `${path} returned ${res.status()}`);
  return { page, ctx, errors };
}

const sideScroll = (page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
const filter = (page) => page.getByRole("searchbox", { name: "Filter skills by name or job" });

for (const size of SIZES) {
  test(`${size.name}: the skills index lists every skill and filters it`, async () => {
    const { page, ctx, errors } = await open(size, "/skills");
    const rows = page.locator("main li h3 a[href^='/skills/']");
    assert.equal(await rows.count(), data.skills.length, "every skill has a row before any filtering");
    // How a skill starts, in the wording every page shares.
    const typed = data.skills.find((x) => x.typedOnly);
    assert.ok(typed, "the catalog has a typed-only skill to check the wording on");
    assert.ok(await page.locator("li", { has: page.locator(`a[href='/skills/${typed.name}']`) }).getByText(`Type /${typed.name} to run`).count());
    for (const g of data.groups) {
      assert.ok(await page.locator(`section#${g.id}`).count(), `section #${g.id} is the group's anchor`);
      assert.equal(await page.locator(`section#${g.id} li h3 a`).count(), g.skills.length, `${g.title} lists its skills`);
    }
    // The page filter is its own named search landmark, distinct from the header search.
    assert.equal(await page.getByRole("search", { name: "Filter skills" }).count(), 1, "the filter has a named search landmark");

    await filter(page).fill("animation");
    const n = await rows.count();
    assert.ok(n > 0 && n < data.skills.length, `filtering "animation" leaves ${n} rows`);
    assert.match(await page.locator("[aria-live=polite]").filter({ hasText: "skills match" }).innerText(), new RegExp(`${n} of ${data.skills.length} skills match`));
    assert.equal(new URL(page.url()).searchParams.get("q"), "animation", "the filter is shareable from the URL");

    await filter(page).press("Escape");
    assert.equal(await rows.count(), data.skills.length, "Escape clears the filter");

    await filter(page).fill("zzzz-no-such-skill");
    await page.getByRole("button", { name: "clear the filter" }).click();
    assert.equal(await rows.count(), data.skills.length, "the empty state clears back to every skill");

    for (const name of [/^Borrowed/, /^Filters/, "By author", "By kit"]) assert.equal(await page.getByRole("button", { name }).count(), 0, `no ${name} switch: every skill is AtlasSkills', in one plugin`);

    assert.ok((await sideScroll(page)) <= 1, "/skills scrolls sideways");
    assert.deepEqual(errors, []);
    await ctx.close();
  });

  test(`${size.name}: a shared skills view opens as it was shared`, async () => {
    const { page, ctx } = await open(size, "/skills?q=motion&from=borrowed&by=author");
    await page.waitForFunction(() => document.querySelector("input[type=search][aria-label^='Filter']")?.value === "motion");
    // An old shared link still opens: the text filter applies and the groups stay.
    const n = await page.locator("main li h3 a[href^='/skills/']").count();
    assert.ok(n > 0 && n < data.skills.length, `"motion" still filters the list (${n} rows)`);
    assert.ok(await page.locator("main section.sg").count(), "matching skills are listed in groups");
    await ctx.close();
  });

  test(`${size.name}: following a link to /skills resets a shared view, and Back and Forward bring it back`, async () => {
    const { page, ctx, errors } = await open(size, "/skills?q=motion&from=borrowed&by=author");
    await page.waitForFunction(() => document.querySelector("input[type=search][aria-label^='Filter']")?.value === "motion");
    // The header's Skills link (clicked in the page, as the menu on a phone is folded away).
    await page.locator('header a[href="/skills"]').first().evaluate((a) => a.click());
    await page.waitForFunction(() => location.search === "");
    await page.waitForFunction(() => document.querySelector("input[type=search][aria-label^='Filter']")?.value === "");
    assert.equal(await page.locator("main li h3 a[href^='/skills/']").count(), data.skills.length, "every skill shows again");
    assert.equal(new URL(page.url()).search, "", "the address stays clean");

    await page.goBack();
    await page.waitForFunction(() => document.querySelector("input[type=search][aria-label^='Filter']")?.value === "motion");
    await page.goForward();
    await page.waitForFunction(() => document.querySelector("input[type=search][aria-label^='Filter']")?.value === "");

    // Typing keeps working, including a trailing space between two words.
    await filter(page).pressSequentially("code review");
    assert.equal(await filter(page).inputValue(), "code review");
    assert.equal(new URL(page.url()).searchParams.get("q"), "code review");
    assert.deepEqual(errors, []);
    await ctx.close();
  });

  test(`${size.name}: the old kit addresses land on the group that holds their commands`, async () => {
    for (const [from, to] of [["/kits", ""], ["/kits/design-kit", "#design"], ["/kits/engineering-kit", "#engineering"], ["/kits/working-style", "#methods"]]) {
      const { page, ctx, errors } = await open(size, from);
      const u = new URL(page.url());
      assert.equal(u.pathname + u.hash, `/skills${to}`, from);
      if (to) assert.ok(await page.locator(`section${to}`).isVisible(), `${to} is on the page`);
      assert.deepEqual(errors, []);
      await ctx.close();
    }
  });
}
