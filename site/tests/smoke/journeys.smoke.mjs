// Browser smoke journeys against a production build, at desktop and phone sizes.
//   npm run build && npm run smoke
// Set SMOKE_URL to test a running site instead of starting `next start` here.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { smokeTarget } from "./run.mjs";
import { createRequire } from "node:module";
import { chromium } from "playwright";
import { AGENTS, INSTALL_MESSAGE } from "../../lib/site.ts";
import { STEPS, LESSONS, REQUEST } from "../../lib/start.ts";
import { STARTS } from "../../lib/starts.ts";

const require = createRequire(import.meta.url);
const data = require("../../content/generated.json");
let target, base, browser;

const SIZES = [
  // Wider than the 1248px menu bar, so the full header row is under test; the tablet journey covers the menu bar.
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

async function noSideScroll(page, path) {
  const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  assert.ok(over <= 1, `${path} scrolls sideways by ${over}px`);
}

const clipboard = (page) => page.evaluate(() => navigator.clipboard.readText());

for (const size of SIZES) {
  test(`${size.name}: home page copies the install steps and leads to the library`, async () => {
    const { page, ctx, errors } = await open(size, "/");
    await noSideScroll(page, "/");
    // The homepage is one screen. Install copies one message for any agent on the click and opens /install, which
    // flashes Copied and offers to open an agent. The message itself is never shown. It is the same on a phone and a computer.
    assert.ok(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight) <= 1, "the homepage does not scroll");
    await page.locator(".launch__go", { hasText: "Install AtlasSkills" }).click();
    await page.waitForURL(/\/install$/);
    await page.locator(".inst__note", { hasText: "Message copied" }).waitFor();
    assert.equal(await clipboard(page), INSTALL_MESSAGE, "Install copies the message to paste into an agent");
    await page.locator(".inst__chip", { hasText: "Copied" }).waitFor({ state: "attached" });
    assert.equal(await page.locator(".inst__say").count(), 0, "the message is not shown");
    assert.ok(await page.locator(".inst__agent", { hasText: "Claude Code" }).isVisible(), "a link opens the agent");
    await page.getByRole("button", { name: "Copy install" }).click();
    assert.equal(await clipboard(page), INSTALL_MESSAGE, "the install page copies the same message");
    // The by-hand commands sit behind the Run it yourself tab.
    await page.getByRole("tab", { name: "Run it yourself" }).click();
    for (const agent of ["claude", "any"].map((id) => AGENTS.find((a) => a.id === id))) {
      await page.getByRole("tab", { name: agent.label }).click();
      const copy = page.locator("#inst-cmd").getByRole("button", { name: /^Copy/ });
      await copy.click();
      assert.equal(await clipboard(page), agent.steps.join("\n"), `${agent.label} tab copies every step`);
    }
    // Explore opens a drawer that goes straight to each part of the site.
    await page.getByRole("button", { name: "Explore AtlasSkills" }).click();
    await page.getByRole("dialog", { name: "Explore AtlasSkills" }).getByRole("link", { name: /^Prompts/ }).click();
    await page.waitForURL(/\/prompts$/);
    assert.deepEqual(errors, []);
    await ctx.close();
  });

  test(`${size.name}: the header reaches every section and search`, async () => {
    const { page, ctx, errors } = await open(size, "/prompts");
    if (size.name === "phone") {
      await page.getByRole("button", { name: "Menu", exact: true }).click();
      await page.getByRole("dialog").getByRole("link", { name: /^Skills/ }).click();
    } else {
      await page.getByRole("banner").getByRole("link", { name: /^Skills/ }).click();
    }
    await page.waitForURL(/\/skills$/);
    // Search opens from the header: the field-shaped button on a computer, the Search button on a phone.
    const banner = page.getByRole("banner");
    await (size.name === "phone" ? banner.getByRole("button", { name: "Search", exact: true }) : banner.getByRole("button", { name: /^Search prompts/ })).click();
    await page.getByRole("combobox", { name: "Search the library" }).fill("slow page");
    await page.locator('#search-results a[role="option"]').first().waitFor();
    await noSideScroll(page, "/skills");
    assert.deepEqual(errors, []);
    await ctx.close();
  });

  test(`${size.name}: the search palette opens, copies, opens a result and remembers it`, async () => {
    const p = data.prompts.find((x) => x.id === "PG02" && !x.replacedBy);
    const { page, ctx, errors } = await open(size, "/skills");
    const mod = process.platform === "darwin" ? "Meta" : "Control";
    // The shortcut hint reads "⌘K" or "Ctrl K" once the page has hydrated and the shortcut listener is attached.
    await page.getByRole("banner").locator(".kbd", { hasText: "K" }).waitFor({ state: "attached" });
    await page.keyboard.press(`${mod}+k`);
    const box = page.getByRole("combobox", { name: "Search the library" });
    await box.waitFor();
    assert.ok(await box.evaluate((el) => el === document.activeElement), "the field has focus");
    // With nothing typed it offers the main pages.
    await page.locator('#search-results a[role="option"][href="/install"]').waitFor();
    await box.fill("PG02");
    const first = page.locator('#search-results a[role="option"]').first();
    await first.waitFor();
    assert.equal(await first.getAttribute("href"), `/prompts/${p.slug}`, "an exact id comes first");
    assert.equal(await first.getAttribute("aria-selected"), "true");
    assert.equal(await box.getAttribute("aria-activedescendant"), await first.getAttribute("id"));
    await box.press(`${mod}+Enter`);
    await page.getByRole("status").filter({ hasText: "copied" }).waitFor();
    assert.equal(await clipboard(page), p.payload, "the palette copies the same text as the prompt page");
    // Escape clears the query first, then closes.
    await box.press("Escape");
    assert.equal(await box.inputValue(), "");
    await box.press("Escape");
    await box.waitFor({ state: "hidden" });
    // "/" opens it too; arrows move and Enter opens the result.
    await page.keyboard.press("/");
    await box.waitFor({ timeout: 5000 }).catch(async () => {
      const state = await page.evaluate(() => ({ open: document.querySelector("dialog.cmdk")?.open, active: document.activeElement?.outerHTML.slice(0, 160) }));
      assert.fail(`"/" did not reopen the palette: ${JSON.stringify(state)}; page errors: ${JSON.stringify(errors)}`);
    });
    await box.fill("method");
    await page.locator('#search-results a[role="option"][href="/skills/method"]').waitFor();
    await box.press("Enter");
    await page.waitForURL(/\/skills\/method$/);
    await box.waitFor({ state: "hidden" });
    await page.keyboard.press(`${mod}+k`);
    const recent = page.getByRole("group", { name: "Recent" });
    await recent.locator('a[href="/skills/method"]').waitFor();
    await recent.locator(`a[href="/prompts/${p.slug}"]`).waitFor();
    await noSideScroll(page, "/skills/method");
    assert.deepEqual(errors, []);
    await ctx.close();
  });

  test(`${size.name}: search downloads nothing until someone starts to search`, async () => {
    const ctx = await browser.newContext({ ...size });
    const page = await ctx.newPage();
    const fetched = [];
    page.on("request", (r) => { if (/\/search-(index(\.v2)?\.json|copy\/)/.test(r.url())) fetched.push(new URL(r.url()).pathname); });
    await page.goto(base + "/start", { waitUntil: "networkidle" });
    // Time for any idle or deferred fetch to start.
    await page.waitForTimeout(3000);
    assert.deepEqual(fetched, [], "the index loads before any sign of search");
    const banner = page.getByRole("banner");
    const index = page.waitForResponse((r) => r.url().endsWith("/search-index.v2.json"));
    await (size.name === "phone" ? banner.getByRole("button", { name: "Search", exact: true }).tap() : banner.getByRole("button", { name: /^Search/ }).hover());
    assert.equal((await index).status(), 200);
    const entries = await (await index).json();
    assert.ok(entries.some((e) => e.copy) && entries.every((e) => !e.copy || e.copy.text === undefined), "the index carries Copy labels without the texts");
    await ctx.close();
  });

  test(`${size.name}: a Copy text that is gone says the result changed`, async () => {
    const { page, ctx, errors } = await open(size, "/skills");
    const mod = process.platform === "darwin" ? "Meta" : "Control";
    await page.getByRole("banner").locator(".kbd", { hasText: "K" }).waitFor({ state: "attached" });
    await page.keyboard.press(`${mod}+k`);
    const box = page.getByRole("combobox", { name: "Search the library" });
    await page.route("**/search-copy/skill/method*", (r) => r.fulfill({ status: 404, body: "" }));
    await box.fill("method");
    const opt = page.locator('#search-results a[role="option"][href="/skills/method"]').first();
    await opt.waitFor();
    await opt.hover();
    await box.press(`${mod}+Enter`);
    await page.getByRole("status").filter({ hasText: "changed in an update" }).waitFor();
    assert.deepEqual(errors, []);
    await ctx.close();
  });

  test(`${size.name}: a prompt page copies the whole prompt with its rules`, async () => {
    const p = data.prompts.find((x) => x.id === "PG01");
    const path = `/prompts/${p.slug}`;
    const { page, ctx, errors } = await open(size, path);
    await noSideScroll(page, path);
    // The page's one main Copy, in the payload panel's bar (related prompts further down have their own).
    const main = page.locator(".pd-payload button.pd-copy", { hasText: "Copy prompt" });
    assert.equal(await main.count(), 1);
    await main.click();
    assert.equal(await clipboard(page), p.payload);
    // The text on screen is the text that was copied.
    assert.equal(await page.locator(".pd-text").textContent(), p.payload);
    assert.deepEqual(errors, []);
    await ctx.close();
  });

  test(`${size.name}: a step-by-step recipe copies step 1 and each step on its own`, async () => {
    const p = data.prompts.find((x) => x.split && x.planSteps?.filter((st) => st.copy).length >= 2);
    assert.ok(p, "needs a step-by-step recipe with two or more copyable steps");
    const path = `/prompts/${p.slug}`;
    const { page, ctx, errors } = await open(size, path);
    await noSideScroll(page, path);
    const main = page.locator(".pd-payload button.pd-copy", { hasText: "Copy step 1" });
    assert.equal(await main.count(), 1);
    await main.click();
    assert.equal(await clipboard(page), p.payload);
    const i = p.planSteps.findIndex((st, k) => k > 0 && st.copy);
    await page.locator(`[data-step="${i}"] button.pd-stepcopy`).click();
    assert.equal(await clipboard(page), p.planSteps[i].copy);
    // With the clipboard blocked, that step's exact text shows beside the step, selected for Cmd/Ctrl+C.
    await page.evaluate(() => { navigator.clipboard.writeText = () => Promise.reject(new Error("blocked")); });
    await page.locator(`[data-step="${i}"] button.pd-stepcopy`).click();
    const shown = page.locator(`[data-step-slot="${i}"] .pd-text`);
    await shown.waitFor();
    assert.equal(await shown.textContent(), p.planSteps[i].copy);
    assert.equal(await page.evaluate(() => String(getSelection())), p.planSteps[i].copy);
    assert.deepEqual(errors, []);
    await ctx.close();
  });

  test(`${size.name}: the prompt hub leads with starting points that copy`, async () => {
    const { page, ctx, errors } = await open(size, "/prompts");
    await noSideScroll(page, "/prompts");
    const cards = page.locator(".starts2 .st");
    const n = await cards.count();
    assert.ok(n >= 3, "Start here shows its picks");
    for (let i = 0; i < n; i++) {
      const href = await cards.nth(i).locator(".st__pick a").getAttribute("href");
      const p = data.prompts.find((x) => `/prompts/${x.slug}` === href);
      assert.ok(STARTS.some((s) => s.pick === p.id), `${p.id} is a STARTS pick`);
      await cards.nth(i).getByRole("button", { name: /^Copy/ }).click();
      assert.equal(await clipboard(page), p.payload, `start ${i} copies ${p.id}`);
    }
    assert.deepEqual(errors, []);
    await ctx.close();
  });

  test(`${size.name}: a skill page gives working install commands`, async () => {
    const s = data.skills.find((x) => x.name === "keen");
    const path = `/skills/${s.name}`;
    const { page, ctx, errors } = await open(size, path);
    await noSideScroll(page, path);
    const copy = page.locator("#install .ip-copy");
    await copy.click();
    assert.equal(await clipboard(page), `claude plugin marketplace add AtlasScope/atlasskills\nclaude plugin install ${data.plugin.name}@atlasscope`);
    await page.locator("#install").getByRole("tab").nth(1).click();
    await copy.click();
    assert.equal(await clipboard(page), `npx skills add AtlasScope/atlasskills --skill ${s.name}`);
    assert.deepEqual(errors, []);
    await ctx.close();
  });

  test(`${size.name}: the first-app guide walks every step and copies the request`, async () => {
    const { page, ctx, errors } = await open(size, "/start");
    await noSideScroll(page, "/start");
    await page.getByRole("link", { name: `Start: ${STEPS[0].title}` }).click();
    for (let i = 0; i < STEPS.length; i++) {
      await page.waitForURL(new RegExp(`/start/${STEPS[i].slug}$`));
      await noSideScroll(page, `/start/${STEPS[i].slug}`);
      assert.equal(await page.getByRole("heading", { level: 1 }).textContent(), STEPS[i].title);
      if (STEPS[i].slug === "create") {
        await page.getByRole("button", { name: "Copy the request" }).click();
        assert.equal(await clipboard(page), REQUEST);
      }
      if (i < STEPS.length - 1) await page.getByRole("link", { name: `Next: ${STEPS[i + 1].title}` }).click();
    }
    // The guide hands off to the lessons, and each lesson copies its action.
    await page.getByRole("link", { name: `Next: ${LESSONS[0].title}` }).click();
    await page.waitForURL(new RegExp(`/learn/${LESSONS[0].slug}$`));
    for (const l of LESSONS) {
      await page.goto(`${base}/learn/${l.slug}`);
      await noSideScroll(page, `/learn/${l.slug}`);
      const [a] = l.actions;
      await page.getByRole("button", { name: a.label }).click();
      assert.equal(await clipboard(page), a.text, `${l.slug} copies its action`);
    }
    assert.deepEqual(errors, []);
    await ctx.close();
  });
}

// Tablet width (the menu bar with search in it): the menu opens and links work, and an open menu closes itself when
// the window widens past the menu bar (an iPad turned to landscape), so the page never stays locked behind it.
test("tablet: the menu works and closes when the window widens", async () => {
  const size = { name: "tablet", viewport: { width: 1024, height: 768 } };
  const { page, ctx, errors } = await open(size, "/prompts");
  await page.getByRole("button", { name: "Menu", exact: true }).click();
  await page.getByRole("dialog").waitFor();
  await page.setViewportSize({ width: 1366, height: 1024 });
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  await page.getByRole("banner").getByRole("link", { name: /^Skills/ }).click();
  await page.waitForURL(/\/skills$/);
  assert.deepEqual(errors, []);
  await ctx.close();
});

