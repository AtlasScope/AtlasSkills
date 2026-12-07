// The decision page: its template passes its own check at phone and laptop widths, a page with the habits the
// reference forbids fails it, and the skills that end runs on it point at the reference.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { hasNumber, saysHowToReply, pageScript } from "../scripts/decision-page.mjs";
import { browserSkip, launch } from "./browser.mjs";

const keen = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const skills = path.dirname(keen);
const RAW = fs.readFileSync(path.join(keen, "assets/decision-page.html"), "utf8");
const TEMPLATE = RAW.replaceAll("{{TOOL}}", "Experience · Keen");

test("a fact needs a number, in figures or words; a decision needs to say how to reply", () => {
  assert.equal(hasNumber("6 clicks to News"), true);
  assert.equal(hasNumber("None: the menu has no News"), true);
  assert.equal(hasNumber("The menu is confusing"), false);
  assert.equal(saysHowToReply("Reply in chat: yes, or name another option."), true);
  assert.equal(saysHowToReply("Should we build it?"), false);
});

// Four stacked mock-ups, a gridded frame, a small switch, a scrolling phone and no way to answer.
const BAD = `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>
body{margin:0;background:linear-gradient(#eee 1px,transparent 1px) 0 0/30px 30px}
.phone{width:380px;height:500px;overflow-y:auto}.phone div{height:900px}
button{min-height:30px}</style></head><body>
<h1 data-part="answer">Front page</h1>
<div data-part="decision"><p>Which one do you like?</p></div>
<ul data-part="why"><li>The menu is confusing</li></ul>
<div data-part="picture"><div data-switch="size"><button aria-pressed="true">Phone</button><button>Desk</button></div>
<div class="phone"><div data-screen>A</div></div><div class="phone"><div data-screen>B</div></div></div>
<details open data-part="detail"><summary>Files</summary>x</details>
</body></html>`;

const run = async (page, html, width) => {
  await page.setViewportSize({ width, height: 900 });
  await page.setContent(html);
  return page.evaluate(pageScript());
};

test("the template passes at 390 and 1280 wide; the bad page fails for each habit", { skip: browserSkip }, async () => {
  const browser = await launch();
  try {
    const page = await browser.newPage();
    for (const width of [390, 1280]) {
      const r = await run(page, TEMPLATE, width);
      assert.deepEqual(r.problems, [], `template at ${width}: ${r.problems.join(" | ")}`);
      assert.deepEqual(r.options, ["Today", "Option B"]);
      assert.equal(await page.locator("[data-switch=option] [aria-pressed=true]").textContent(), "Option B", "switches put back");
    }
    assert.match((await run(page, RAW, 390)).problems.join(" "), /still says \{\{TOOL\}\}/, "an unfilled header is caught");
    const bad = (await run(page, BAD, 390)).problems.join("\n");
    for (const want of [/No AtlasScope header/, /size part/, /decision part comes before|why part comes before/, /no number/, /how to reply/, /open when the page loads/,
      /background picture/, /No switch between versions/, /2 drawn screens/, /under 44/, /scrolls inside the page/]) assert.match(bad, want);
  } finally { await browser.close(); }
});

test("with a tall drawn phone, a laptop fills the question's column instead of leaving it empty", { skip: browserSkip }, async () => {
  const tall = (css) => TEMPLATE.replace("</style></head>", `[data-screen]{min-height:1600px}${css}</style></head>`);
  const browser = await launch();
  try {
    const page = await browser.newPage();
    assert.deepEqual((await run(page, tall(""), 1280)).problems, []);
    const under = await run(page, tall('.top{grid-template-areas:"q pic" "size size" "detail detail"}'), 1280);
    assert.match(under.problems.join(" "), /empty column/);
  } finally { await browser.close(); }
});

test("the skills that end a run on the decision page carry the same reference and point to it", () => {
  const ref = fs.readFileSync(path.join(keen, "references/decision-page.md"), "utf8");
  for (const skill of ["keen", "experience"]) {
    const dir = path.join(skills, skill);
    assert.equal(fs.readFileSync(path.join(dir, "references/decision-page.md"), "utf8"), ref, `${skill} carries Keen's copy`);
    assert.ok(fs.readFileSync(path.join(dir, "SKILL.md"), "utf8").includes("references/decision-page.md"), `${skill}/SKILL.md links it`);
  }
  assert.match(fs.readFileSync(path.join(skills, "experience/jobs/rethink.md"), "utf8"), /decision-page\.md/);
  const shape = fs.readFileSync(path.join(keen, "jobs/shape.md"), "utf8");
  assert.doesNotMatch(shape, /\*\*No visual design\.\*\* No colours, fonts or polish/, "shape draws in the product's look where one exists");
  assert.doesNotMatch(shape, /Draw each as a plain grey wireframe/);
});
