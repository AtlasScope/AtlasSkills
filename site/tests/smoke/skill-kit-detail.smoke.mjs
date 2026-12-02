// Skill and kit detail pages (lane W7): every install control copies its exact command, the section list jumps to
// its heading, the page never scrolls sideways, and no script errors. Desktop and phone, light and dark.
//   npm run build && node --test tests/smoke/skill-kit-detail.smoke.mjs
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { smokeTarget } from "./run.mjs";
import { createRequire } from "node:module";
import { chromium } from "playwright";
import { SITE, KIT_GUIDE, kitInstallMessage } from "../../lib/site.ts";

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

async function open(size, scheme, path) {
  const ctx = await browser.newContext({ ...size, colorScheme: scheme, permissions: ["clipboard-read", "clipboard-write"] });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const res = await page.goto(base + path, { waitUntil: "networkidle" });
  assert.equal(res.status(), 200, `${path} returned ${res.status()}`);
  const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  assert.ok(over <= 1, `${path} scrolls sideways by ${over}px`);
  assert.equal(await page.locator("h1").count(), 1, `${path} has one h1`);
  return { page, ctx, errors };
}

const clipboard = (page) => page.evaluate(() => navigator.clipboard.readText());

for (const size of SIZES) for (const scheme of ["light", "dark"]) {
  test(`${size.name} ${scheme}: skill pages copy exact install commands`, async () => {
    for (const name of ["keen", "studio", "grill-me"]) {
      const s = data.skills.find((x) => x.name === name);
      const { page, ctx, errors } = await open(size, scheme, `/skills/${name}`);
      // Install is reachable without scrolling past the skill's text.
      const box = await page.locator("#install").boundingBox();
      assert.ok(box.y < size.viewport.height * (size.isMobile ? 3 : 1), `${name}: install starts at ${box.y}px`);
      await page.getByRole("button", { name: `Copy the command that installs ${name}` }).click();
      assert.equal(await clipboard(page), `npx skills add AtlasScope/agent-kit --skill ${name}`);
      assert.equal(await page.locator("#install .ip-text").textContent(), `npx skills add AtlasScope/agent-kit --skill ${name}`, "shown as copied");
      await page.getByRole("tab", { name: "Whole kit" }).click();
      await page.getByRole("button", { name: `Copy the Claude Code commands that install ${s.kit}` }).click();
      assert.equal(await clipboard(page), `claude plugin marketplace add ${SITE.repoSlug}\nclaude plugin install ${s.kit}@agent-kit`);
      assert.equal(await page.locator("#install .ip-text").textContent(), `claude plugin marketplace add ${SITE.repoSlug}\nclaude plugin install ${s.kit}@agent-kit`, "shown as copied");
      // Arrow keys move between the tabs; C copies the chosen way while focus is in the panel, and not elsewhere.
      await page.getByRole("tab", { name: "Whole kit" }).press("ArrowLeft");
      assert.equal(await page.getByRole("tab", { name: "This skill" }).getAttribute("aria-selected"), "true");
      await page.keyboard.press("c");
      assert.equal(await clipboard(page), `npx skills add AtlasScope/agent-kit --skill ${name}`);
      await page.evaluate(() => navigator.clipboard.writeText("untouched"));
      await page.locator(".sd-doc__src").focus();
      await page.keyboard.press("c");
      assert.equal(await clipboard(page), "untouched", "C outside the panel does nothing");
      assert.deepEqual(errors, []);
      await ctx.close();
    }
  });

  test(`${size.name} ${scheme}: a namespaced kit's skill names both commands`, async () => {
    const { page, ctx, errors } = await open(size, scheme, "/skills/diagnose");
    const runs = await page.locator(".sd-spec dt:text-is('Runs') + dd code").allTextContents();
    assert.deepEqual(runs, ["/diagnose", "/experience-architecture:diagnose"]);
    await page.getByRole("tab", { name: "Whole kit" }).click();
    assert.match(await page.locator("#install .ip-note").textContent(), /\/experience-architecture:diagnose/);
    assert.deepEqual(errors, []);
    await ctx.close();
  });

  test(`${size.name} ${scheme}: a skill's section list jumps to its heading`, async () => {
    const { page, ctx, errors } = await open(size, scheme, "/skills/keen");
    if (size.isMobile) {
      await page.locator(".sd-jump summary").click();
      await page.locator(".sd-jump a").nth(2).click();
    } else {
      await page.locator(".sd-toc a").nth(2).click();
    }
    const id = decodeURIComponent(new URL(page.url()).hash.slice(1));
    assert.ok(id, "the link sets a hash");
    const top = await page.evaluate((i) => document.getElementById(i).getBoundingClientRect().top, id);
    assert.ok(top >= 0 && top < 250, `heading ${id} lands near the top (${top}px)`);
    if (!size.isMobile) {
      await page.waitForFunction((i) => document.querySelector(`.sd-toc a[href="#${i}"]`)?.getAttribute("aria-current") === "location", id);
    }
    assert.deepEqual(errors, []);
    await ctx.close();
  });

  test(`${size.name} ${scheme}: kit pages copy the install message and commands exactly`, async () => {
    for (const k of data.kits) {
      const { page, ctx, errors } = await open(size, scheme, `/kits/${k.name}`);
      // The paste-in message is the first, chosen tab, and its text is shown exactly.
      assert.equal(await page.locator("#install .ip-text").textContent(), kitInstallMessage(k.name));
      await page.getByRole("button", { name: `Copy the message that installs ${k.name}` }).click();
      assert.equal(await clipboard(page), kitInstallMessage(k.name));
      await page.getByRole("tab", { name: "Claude Code" }).click();
      await page.getByRole("button", { name: "Copy the Claude Code commands" }).click();
      assert.equal(await clipboard(page), `claude plugin marketplace add ${SITE.repoSlug}\nclaude plugin install ${k.name}@agent-kit`);
      await page.getByRole("tab", { name: "Codex" }).click();
      await page.getByRole("button", { name: "Copy the Codex commands" }).click();
      assert.equal(await clipboard(page), `codex plugin marketplace add ${SITE.repoSlug}\ncodex plugin add ${k.name}@agent-kit`);
      // How a skill starts stays on one line on desktop; on a phone a row's meta takes at most two lines. Nothing clips.
      const lines = await page.locator(".kd-row__m").evaluateAll((ms) => ms.map((m) => {
        const lh = parseFloat(getComputedStyle(m).lineHeight), start = m.firstElementChild, box = m.getBoundingClientRect();
        const clipped = [...m.querySelectorAll("span, code")].some((e) => e.getBoundingClientRect().right > box.right + 1);
        return [m.closest(".kd-row").querySelector(".kd-row__name").textContent, Math.round(start.getBoundingClientRect().height / lh), Math.round(box.height / lh), clipped];
      }));
      for (const [name, start, all, clipped] of lines) {
        if (!size.isMobile) assert.equal(start, 1, `${k.name}/${name}: how it starts wraps`);
        assert.ok(all <= (size.isMobile ? 2 : 1), `${k.name}/${name}: meta takes ${all} lines`);
        assert.equal(clipped, false, `${k.name}/${name}: meta spills out of its row`);
      }
      // Rows give the command a person types in Claude Code after installing the kit: /kit:name for a namespaced kit.
      const prefix = KIT_GUIDE[k.name]?.type.some((t) => t.startsWith(`/${k.name}:`)) ? `/${k.name}:` : "/";
      const cmds = await page.locator(".kd-row__m code").allTextContents();
      assert.deepEqual(cmds.sort(), k.skills.map((n) => `${prefix}${n}`).sort(), `${k.name}: row commands`);
      // Every skill in the kit is listed once, linked to its page.
      const links = await page.locator(".kd-row__name a").evaluateAll((as) => as.map((a) => a.getAttribute("href")));
      assert.deepEqual([...links].sort(), k.skills.map((n) => `/skills/${n}`).sort());
      assert.deepEqual(errors, []);
      await ctx.close();
    }
  });
}

// A Copy stays in reach wherever the reader is on the page: the panel's own (sticky in its bar) or, once the panel
// has scrolled away, the compact bar. Never both at once, and the bar copies the chosen way exactly.
const copyInReach = (page) => page.evaluate(() => {
  const head = document.querySelector(".top").getBoundingClientRect().bottom; // the line FloatingCopy measures against
  const shown = [...document.querySelectorAll("#install .ip-copy, #install .fcopy__copy")].filter((b) => {
    const r = b.getBoundingClientRect();
    if (r.top < head - 1 || r.bottom > innerHeight + 1 || !r.width) return false;
    return b.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
  });
  return shown.map((b) => b.className);
});

for (const size of SIZES) {
  test(`${size.name}: a Copy is on screen at every scroll depth`, async () => {
    for (const path of ["/skills/keen", "/kits/design-kit"]) {
      const { page, ctx, errors } = await open(size, "light", path);
      for (const at of [0, 0.35, 0.7, 1]) {
        await page.evaluate((f) => window.scrollTo(0, f * (document.documentElement.scrollHeight - innerHeight)), at);
        await page.waitForTimeout(450);
        const shown = await copyInReach(page);
        if (at === 0 && !shown.length) continue; // above the panel on a phone: the reader hasn't reached install yet
        assert.equal(shown.length, 1, `${path} at ${at * 100}%: Copy in reach (${shown.join(", ") || "none"})`);
      }
      // Pixel by pixel through the hand-off, where the panel's Copy slides under the header: never zero, never two.
      await page.emulateMedia({ reducedMotion: "reduce" });
      const handoff = await page.evaluate(() => {
        const w = document.querySelector("#install .ip-copywrap"), head = document.querySelector(".top").getBoundingClientRect().bottom;
        return scrollY + w.getBoundingClientRect().top - head;
      });
      for (let dy = -40; dy <= 120; dy += 4) {
        await page.evaluate((y) => window.scrollTo(0, y), Math.max(0, handoff + dy));
        await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
        const shown = await copyInReach(page);
        assert.equal(shown.length, 1, `${path} at hand-off ${dy}px: Copy in reach (${shown.join(", ") || "none"})`);
      }
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      await page.waitForTimeout(300);
      // At the bottom the bar is the Copy in reach: it copies the chosen way, and C works with focus on it.
      const bar = page.locator("#install .fcopy__copy");
      if (await bar.isVisible()) {
        const first = await page.locator("#install .ip-text").textContent();
        await bar.click();
        assert.equal(await clipboard(page), first);
        await page.evaluate(() => navigator.clipboard.writeText("untouched"));
        await bar.focus();
        await page.keyboard.press("c");
        assert.equal(await clipboard(page), first);
      }
      assert.deepEqual(errors, []);
      await ctx.close();
    }
  });
}
