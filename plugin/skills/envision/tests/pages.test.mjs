import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const skill = fileURLToPath(new URL("../", import.meta.url));
const hasStudio = fs.existsSync(path.resolve(skill, "../studio/scripts/lib/page.mjs"));
const fixture = text => `<!doctype html><html lang="en"><head><title>Test</title>
<style>:root{--studio-accent:#126455;--studio-gap: 18px}
h1{color:var(--studio-accent);margin:var(--studio-gap)}</style></head>
<body><h1 data-studio="headline">${text}</h1><button id="add" data-action="add">Add</button><output>1</output>
<script>document.querySelector('button').onclick=()=>document.querySelector('output').value++;</script>
<footer>Still here</footer></body></html>`;
function setup(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "envision-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const file = name => path.join(dir, name);
  const put = (name, source) => fs.writeFileSync(file(name), source);
  const spec = { project: "Clay </script> room", recommended: "group", directions: [
    { id: "date", name: "Date first", idea: "Start with a day.", tradeoff: "Fewer choices." },
    { id: "group", name: "Group first", idea: "Find enough seats.", tradeoff: "More days to check." },
  ] };
  const manifest = () => put("envision.json", JSON.stringify(spec));
  manifest();
  put("group.html", fixture("Find seats"));
  put("date.html", fixture("Find a day"));
  function run(root = skill) {
    return spawnSync(process.execPath, [path.join(root, "scripts/envision.mjs"), "build", dir], { encoding: "utf8" });
  }
  function build(root) {
    const result = run(root);
    assert.equal(result.status, 0, result.stderr);
    return result.stdout;
  }
  return { dir, file, put, spec, manifest, run, build };
}

test("standalone comparison works without Studio and protects existing files", t => {
  const { file, put, build, run, spec, manifest } = setup(t);
  const alone = file("envision");
  for (const name of ["scripts", "assets"]) fs.cpSync(path.join(skill, name), path.join(alone, name), { recursive: true });
  assert.match(build(alone), /Comparison only/);
  const gallery = fs.readFileSync(file("index.html"), "utf8");
  assert.match(gallery, /data-atlasscope="Envision"/);
  assert.doesNotMatch(gallery, /Clay <\/script>/);
  spec.directions[1].id = "../group";
  manifest();
  assert.match(run(alone).stderr, /unique lowercase/);
  spec.directions[1].id = "group";
  manifest();
  put("group.html", fixture("Group").replace("<footer>", '<img src="photo.png"><footer>'));
  assert.match(run(alone).stderr, /self-contained/);
  assert.equal(fs.readFileSync(file("index.html"), "utf8"), gallery);
  put("index.html", "My page");
  assert.match(run().stderr, /already in use/);
  assert.equal(fs.readFileSync(file("index.html"), "utf8"), "My page");
});

test("a revision gets its own working copy and invalid bindings fail clearly", { skip: !hasStudio }, t => {
  const { dir, file, put, run, build } = setup(t);
  const original = build();
  assert.equal(build(), original);
  const sessions = () => fs.readdirSync(dir).filter(n => n.startsWith("studio-group-"));
  const first = sessions()[0], source = path.join(first, "project.js");
  const preserved = fs.readFileSync(file(source), "utf8");
  // Markup inside JavaScript must never become an editable field, including
  // when a browser accepts an unconventional closing tag.
  put("group.html", fixture("Find &amp; book seats").replace("</script>",
    `const template = '<p data-studio="headline">Example</p>';</script\t\n data-end>`));
  build();
  assert.equal(sessions().length, 2);
  assert.equal(fs.readFileSync(file(source), "utf8"), preserved);
  put("group.html", fixture("Find seats"));
  put(source, "Local edits");
  assert.match(run().stderr, /already in use/);
  assert.equal(fs.readFileSync(file(source), "utf8"), "Local edits");
  put("group.html", fixture("Seats<script>let loaded = true</script>"));
  assert.match(run().stderr, /outside the editable text/);
  put("group.html", fixture("<span>Seats</span>"));
  assert.match(run().stderr, /text-only/);
  put("group.html", fixture("Seats").replace('"headline"', '"gap"'));
  assert.match(run().stderr, /Duplicate/);
});

const base = process.env.MOTION_PLAYWRIGHT_DIR;
const require = createRequire(base ? path.resolve(base, "package.json") : import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); }
catch (e) { if (e.code !== "MODULE_NOT_FOUND" || base || process.env.KEEN_REQUIRE_BROWSER === "1") throw e; }

test("from the gallery to a working page, with separate edits, undo, review and lossless export", {
  skip: !hasStudio || !chromium ? "Needs Studio and Playwright" : false,
}, async t => {
  const { file, build } = setup(t);
  build();
  const browser = await chromium.launch({ headless: true });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  const gallery = pathToFileURL(file("index.html")).href;
  const download = async action => {
    const [file] = await Promise.all([
      page.waitForEvent("download"),
      page.click('[data-act="' + action + '"]'),
    ]);
    return fs.readFileSync(await file.path(), "utf8");
  };
  await page.goto(gallery);
  const design = page.frameLocator("main iframe");
  assert.equal(await design.locator("h1").innerText(), "Find seats");
  await design.locator("button").click();
  assert.equal(await design.locator("output").innerText(), "2");
  await page.click("nav a");
  const frame = page.frameLocator("#canvas iframe");
  assert.equal(await frame.locator("h1").innerText(), "Find seats");
  assert.equal(await download("download"), fixture("Find seats"));
  const category = page.locator('#category');
  assert.equal(await category.inputValue(), 'looks');
  assert.equal(await page.locator('.look iframe').count(), 4);
  assert.equal(await page.locator('[data-look="@base"]').getAttribute("aria-pressed"), "true");
  await frame.locator("button").click();
  await page.locator('[data-look="sky"]').click();
  await frame.locator('html:not([style*="--studio-accent: #126455"])').waitFor({ state: 'attached' });
  assert.equal(await page.locator('[data-look="sky"]').getAttribute('aria-pressed'), 'true');
  assert.equal(await frame.locator("output").innerText(), "2");
  await page.click('#pin');
  await page.click('#undo');
  assert.equal(await download("download"), fixture("Find seats"));
  await page.click('[data-act="next"]');
  assert.equal(await category.inputValue(), 'colours');
  assert.equal(await page.locator("input[type=color]").count(), 0);
  const swatch = page.locator(".sw [data-sw]").nth(1);
  const picked = await swatch.getAttribute("data-sw");
  await swatch.click();
  assert.equal(await swatch.getAttribute("aria-pressed"), "true");
  await frame.locator(`html[style*="--studio-accent: ${picked}"]`).waitFor({state:"attached"});
  await page.locator('[data-fine="shades-accent"] summary').click();
  await page.getByRole('button', { name: 'Blue', exact: true }).click();
  const shade = page.locator('.pl-shade').nth(3);
  const hex = await shade.getAttribute('data-val');
  await shade.click();
  await frame.locator(`html[style*="--studio-accent: ${hex}"]`).waitFor({state:"attached"});
  await page.reload();
  assert.equal(await page.locator('[data-fine="shades-accent"] summary span').innerText(), hex);
  await frame.locator("button").click();
  await category.selectOption("words");
  const headline = page.getByLabel("Headline", { exact: true });
  await headline.fill("Room for <four> & friends");
  await headline.blur();
  await category.selectOption("looks");
  await page.locator('[data-look="paper"]').click();
  await frame.getByText("Room for <four> & friends").waitFor();
  await category.selectOption("colours");
  const exact = page.getByLabel('Exact colour');
  if (!await exact.isVisible()) await page.locator('[data-fine="shades-accent"] summary').click();
  await exact.fill("#994422");
  await exact.blur();
  await category.selectOption("size-gap");
  await page.locator('.tile').first().click();
  assert.equal(await page.locator('input[type=range]').inputValue(), "13");
  await page.click("#undo");
  await page.locator('input[type=range]').fill("24");
  await page.click("#undo");
  assert.equal(await page.locator('input[type=range]').inputValue(), "18");
  await page.click("#redo");
  assert.equal(await page.locator('input[type=range]').inputValue(), "24");
  // The isolated page receives live edits asynchronously, including redo.
  await frame.locator('html[style*="--studio-gap: 24px"]').waitFor({ state: "attached" });
  await frame.getByText("Room for <four> & friends").waitFor();
  assert.equal(await frame.locator("output").innerText(), "2");
  assert.deepEqual(await frame.locator("h1").evaluate(el => [getComputedStyle(el).margin, getComputedStyle(el).color]),
    ["24px", "rgb(153, 68, 34)"]);
  assert.equal(await download("download"), fixture("Room for &lt;four&gt; &amp; friends").replace("#126455", "#994422").replace("18px", "24px"));
  await page.evaluate(() => Object.defineProperty(navigator, "clipboard", {
    value: { writeText: async text => { window.requestText = text; } },
  }));
  await page.fill("#ask", "Move the hours above the name");
  await page.click('[data-act="ask"]');
  const request = await page.evaluate(() => window.requestText);
  assert.match(request, /separate Envision preview/);
  assert.match(request, /Move the hours above the name/);
  assert.match(request, /group\.html, revision [0-9a-f]{16}/);
  assert.match(request, /Room for <four> & friends/);
  await page.click("#msgx");
  await page.click('[data-mode="context"]');
  assert.equal(await frame.locator("footer").innerText(), "Still here");
  assert.deepEqual(await frame.locator("body").evaluate(() => [innerWidth, innerHeight]), [1440, 900]);
  await page.click('[data-mode="compare"]');
  const versions = page.locator("#board iframe");
  assert.equal(await versions.count(), 3);
  assert.equal(await versions.first().contentFrame().locator("h1").innerText(), "Find seats");
  await page.click('[data-mode="alone"]');
  await page.click("#review");
  assert.match(await page.locator(".spec").textContent(), /group\.html, revision [0-9a-f]{16}/);
  const saved = await download("export");
  await page.click('[data-act="back"]');
  await page.reload();
  await category.selectOption("words");
  assert.equal(await headline.inputValue(), "Room for <four> & friends");
  await category.selectOption("looks");
  await page.click('[data-look="@base"]');
  assert.equal(await download("download"), fixture("Find seats"));
  await page.click("#review");
  await page.locator("#importfile").setInputFiles({ name: "saved.json", mimeType: "application/json", buffer: Buffer.from(saved) });
  await page.locator(".spec").filter({hasText:"Room for <four>"}).waitFor({ state: "attached" });
  await page.click('[data-act="back"]');
  await category.selectOption("words");
  assert.equal(await headline.inputValue(), "Room for <four> & friends");
  await page.click("#tabs a");
  assert.equal(await design.locator("h1").innerText(), "Find seats");

  await page.setViewportSize({ width: 464, height: 648 });
  await page.goto(gallery);
  await page.click('button[value="date"]');
  assert.equal(await design.locator("h1").innerText(), "Find a day");
  await page.click("nav a");
  assert.equal(await category.inputValue(), "looks");
  await page.locator('.look').nth(1).click();
  await page.locator('[data-act="next"]').click();
  await page.locator('.sw button').nth(1).click();
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  await category.selectOption("looks");
  await page.locator('[data-look="@base"]').click();
  await category.selectOption("words");
  assert.equal(await headline.inputValue(), "Find a day");
  await page.click("#review");
  await page.locator("#importfile").setInputFiles({ name: "saved.json", mimeType: "application/json", buffer: Buffer.from(saved) });
  await page.getByText(/Open these settings in the Envision page/).waitFor();
  await page.click("#msgx");
  assert.equal(await download("download"), fixture("Find a day"));
  assert.equal(fs.readFileSync(file("group.html"), "utf8"), fixture("Find seats"));
  assert.deepEqual(errors, []);
});
