// The studio's build and checks: a fresh page passes its own check, new categories are judged by the same rules the
// page applies, and a module's own helpers can never replace the shell's.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { compile, modules, modulesOf } from "../scripts/lib/build.mjs";
import { checkHtml, dimProblems, extensionProblems } from "../scripts/lib/check.mjs";
import { create, addModules, migrate, write, assemble, sessionModules } from "../scripts/lib/session.mjs";

const build = compile;
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), "studio-test-"));

const withMore = (html, more, css = "") => html
  .replace("const MORE={\n", "const MORE={\n" + more + "\n")
  .replace('<style id="more-css">', '<style id="more-css">' + css);
const RIM = "dims:[{id:'rimLight',module:'button',t:'Rim light',options:[['none','No rim','None.'],['top','From above','A rim on top.']],default:'none',ranges:[{k:'rimK',label:'Brightness',min:0.2,max:1,step:0.05,default:0.6}]}],";

test("a fresh page with every studio passes its own check", () => {
  const all = ["button", "palette", "type", "surface", "spacing", "motion", "icons", "inputs", "selection", "cards", "navigation", "overlays", "feedback", "data", "layout", "imagery"];
  assert.deepEqual(Object.keys(modules()).sort(), [...all].sort(), "every studio in src/ is one the page is tested with");
  assert.deepEqual(checkHtml(build({ modules: all })), []);
  for (const id of all.slice(1)) assert.deepEqual(checkHtml(build({ modules: [id] })), [], `${id} alone`);
});

test("a session's page carries only its own studios", () => {
  const html = build({ modules: ["palette", "type"] });
  assert.match(html, /<meta name="studio-modules" content="palette,type">/);
  assert.match(html, /\/\* ---- palette\/module\.js ---- \*\//);
  assert.doesNotMatch(html, /\/\* ---- (button|inputs|data)\/[a-z]+\.js ---- \*\//);
  assert.ok(html.length < build({ modules: Object.keys(modules()) }).length / 2, "two studios weigh less than half of all sixteen");
  assert.deepEqual(checkHtml(html), []);
});

test("a session keeps its parts in small files and assembles the page from them", () => {
  const dir = tmp();
  assert.deepEqual(create(dir, ["inputs"]), ["inputs"]);
  const project = fs.readFileSync(path.join(dir, "project.js"), "utf8");
  assert.match(project, /inputs:\{\}/);
  assert.doesNotMatch(project, /^  (palette|today|dropSteps):/m, "only the keys this session reads");
  assert.deepEqual(write(dir).problems, []);
  assert.deepEqual(modulesOf(fs.readFileSync(path.join(dir, "index.html"), "utf8")), ["inputs"]);
  addModules(dir, ["button", "palette"]);
  assert.deepEqual(sessionModules(dir), ["button", "palette", "inputs"]);
  assert.match(fs.readFileSync(path.join(dir, "project.js"), "utf8"), /today:\{\}[\s\S]*palette:\{\}/);
  assert.deepEqual(write(dir).problems, []);
  fs.writeFileSync(path.join(dir, "more.js"), "const MORE={ shape:[['notch','Notched','Corners cut.']] ;\n");
  assert.ok(write(dir).problems.some((p) => /^more\.js does not parse/.test(p)), "errors name the file to fix");
});

test("a one-file studio from before is split into session files without losing its parts", () => {
  const dir = tmp();
  const old = withMore(build({ modules: ["button", "palette"] }), "material:[['gold','Gold','Warm metal.']],", ".m-gold{background:gold}")
    .replace("const PROJECT={", "const PROJECT={ /* kept */");
  fs.writeFileSync(path.join(dir, "index.html"), old);
  assert.equal(migrate(dir), true);
  assert.deepEqual(sessionModules(dir), ["button", "palette"]);
  assert.match(fs.readFileSync(path.join(dir, "project.js"), "utf8"), /\/\* kept \*\//);
  assert.match(fs.readFileSync(path.join(dir, "more.css"), "utf8"), /\.m-gold\{background:gold\}/);
  assert.ok(fs.existsSync(path.join(dir, ".studio/index.before-split.html")));
  assert.deepEqual(checkHtml(assemble(dir)), []);
  assert.equal(migrate(dir), false, "only once");
});

test("a new category with CSS for its choices passes; the page's rules are the checker's", () => {
  const html = withMore(build({ modules: ["button"] }), RIM, ".x-rimLight-top .pv .fx{box-shadow:inset 0 2px 0 #fff}");
  assert.deepEqual(checkHtml(html), []);
  assert.deepEqual(extensionProblems(html), []);
});

test("a broken category is reported, so the server keeps serving the last good page", () => {
  const bad = withMore(build({ modules: ["button"] }), "dims:[{id:'Bad id',t:'Broken',options:[['x','X']]}],");
  const problems = extensionProblems(bad);
  assert.ok(problems.some((p) => /id must be/.test(p)), problems.join("\n"));
  assert.ok(problems.some((p) => /2 to 16 choices/.test(p)), problems.join("\n"));
  assert.ok(dimProblems({ dims: [{ id: "rimLight", t: "Rim", options: [["a", "A", "a."], ["b", "B", "b."]] }], }, "").some((p) => /no choice has CSS/.test(p)));
  assert.deepEqual(dimProblems({}, ""), []);
});

test("palette and typography code runs in its own scope, so its helpers cannot replace the shell's", () => {
  const html = build({ modules: ["button", "palette", "type"] });
  for (const f of ["palette/module.js", "type/module.js"]) {
    assert.match(html, new RegExp(`/\\* ---- ${f.replace("/", "\\/")} ---- \\*/\\n\\(\\(\\) => \\{`), f);
  }
  // The shell picks with choose(); a module's internal pick() must not share its name at the top level.
  assert.match(html, /\nfunction choose\(c, op\)/);
});

test("the colour maths gives the same answers it always has", async () => {
  // Fixed expected values, so a change to colour.mjs that moves any colour, ratio or format fails here.
  const C = await import(new URL("../src/studio/colour.mjs", import.meta.url));
  const role = { id: "text", type: "text", side: "dark", against: [["page", 4.5]] };
  assert.equal(C.showRatio(C.ratio("#777777", "#FFFFFF")), "4.4", "a ratio just under 4.5 is rounded down");
  assert.equal(+C.ratio("#1A73E8", "#FFFFFF").toFixed(6), 4.505031);
  assert.deepEqual([C.oklch(0.7, 0.15, 250), C.oklch(0.5, 0.4, 30), C.oklch(1, 0, 0), C.oklch(0, 0, 0)], ["#4BA3F7", "#BB0A00", "#FFFFFF", "#000000"]);
  assert.deepEqual(C.toOklch("#1A73E8").map((v) => +v.toFixed(5)), [0.5737, 0.1946, 257.85776]);
  assert.deepEqual(Object.fromEntries(C.FORMATS.map((f) => [f, C.formatColor("#1A73E8", f)])), {
    hex: "#1A73E8", rgb: "rgb(26 115 232)", "rgb-channels": "26 115 232", "rgb-channels-comma": "26, 115, 232",
    hsl: "hsl(214.08 81.75% 50.59%)", "hsl-channels": "214.08 81.75% 50.59%", "hsl-channels-comma": "214.08, 81.75%, 50.59%",
    oklch: "oklch(0.5737 0.1946 257.86)", "oklch-channels": "0.5737 0.1946 257.86",
  });
  assert.deepEqual([C.familyOf("#1A73E8", true), C.familyOf("#101418", false), C.familyOf("#808080", true)], ["Blue", "Blue", "Neutral"]);
  assert.deepEqual(C.roleRange({ type: "page", side: "dark" }, "#101418").map((v) => +v.toFixed(5)), [0.08, 0.22]);
  assert.deepEqual(C.shadeRows({ type: "accent", side: "dark" }, C.HUES[1], [0.6, 0.93], true), [
    ["Soft", ["#6882A4", "#7893B5", "#89A4C7", "#99B5D9", "#AAC7EB", "#BCD8FE", "#D9EAFF"]],
    ["Mid", ["#4682CC", "#5693DE", "#67A4F1", "#7CB6FF", "#9CC7FF", "#BBD9FF", "#D9EAFF"]],
    ["Vivid", ["#007DF2", "#2F90FF", "#5AA3FF", "#7CB6FF", "#9CC7FF", "#BBD9FF", "#D9EAFF"]],
  ]);
  assert.deepEqual(C.shadeRows({ type: "page", side: "dark" }, C.TINTS[1], [0.08, 0.22], false), [
    ["Faint", ["#010203", "#030406", "#05070A", "#090B0F", "#0E1014", "#131519", "#181B1E"]],
    ["Tinted", ["#010204", "#020408", "#04070D", "#070B12", "#0C1017", "#11161D", "#161B22"]],
    ["Strong", ["#00010A", "#00030F", "#010614", "#030B1A", "#06101F", "#0B1525", "#101B2B"]],
  ]);
  assert.deepEqual([C.familyPreview({ type: "accent", side: "dark" }, C.HUES[5], [0.6, 0.93], true), C.familyPreview({ type: "surface", side: "light" }, C.TINTS[9], [0.88, 1], false)], ["#51C672", "#FAE9CD"]);
  assert.equal(C.applyTint({ type: "surface", side: "dark" }, "#20242A", [80, 0.026]), "#2A2215");
  const values = { text: "#6B7280", page: "#111827" };
  assert.deepEqual(C.failures([role], values).map((f) => ({ ...f, got: +f.got.toFixed(4) })), [{ role: "text", bg: "page", min: 4.5, got: 3.6694 }]);
  assert.equal(C.nearestPassing(role, values), "#7A8190");
});

test("today's button colour must be a colour the page offers, and the page falls back to the project's own", () => {
  const html = build({ modules: ["button"] });
  const withToday = (today) => html.replace(/today:\{[^}]*\}/, `today:${today}`);
  assert.match(html, /today:\{[^}]*\}/, "the fresh page has a today to fill in");
  assert.deepEqual(checkHtml(withToday("{swatch:'Mint'}")), [], "a colour from the bank");
  assert.deepEqual(checkHtml(withToday("{swatch:'Blue'}")), [], "the project's own colour, by its name in brand");
  const problems = checkHtml(withToday("{swatch:'brand'}"));
  assert.equal(problems.length, 1);
  assert.match(problems[0], /today\.swatch 'brand' is not a colour on the page/);
  assert.match(problems[0], /Leave swatch out/);
  assert.match(html, /if \(P\.today\.swatch == null \|\| !SW\.some\(/, "an unknown name starts on the project's colour instead of a lost choice");
});
