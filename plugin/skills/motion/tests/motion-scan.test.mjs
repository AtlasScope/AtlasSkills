// node --test "plugin/skills/motion/tests/*.test.mjs"
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const scan = (dir) => JSON.parse(execFileSync(process.execPath, [path.join(here, "../scripts/motion-scan.mjs"), path.join(here, "fixtures", dir), "--json"], { encoding: "utf8" }));
const rules = (r) => r.findings.map((f) => f.rule);

test("a messy codebase: every planted problem is listed with its file and line", () => {
  const r = scan("app");
  assert.equal(r.filesScanned, 2, "node_modules is skipped");
  for (const rule of ["transition-all", "layout-property", "long-transition", "ease-in", "linear", "infinite", "scale-from-zero", "will-change"]) assert.ok(rules(r).includes(rule), `missing ${rule}`);
  assert.deepEqual(r.system.map((s) => s.rule), ["no-reduced-motion", "duration-sprawl", "easing-sprawl", "no-tokens"]);
  const all = r.findings.find((f) => f.rule === "transition-all" && f.file === "src/styles.css");
  assert.equal(all.line, 1);
  assert.equal(r.findings[0].level, "fix", "fixes sort first");
  assert.equal(r.libraries.motion, 1);
  assert.equal(r.springs.length, 1);
  assert.ok(r.durations.some((d) => d.ms === 800), "Motion durations are read as seconds");
  assert.ok(r.durations.some((d) => d.ms === 700), "Tailwind durations are read");
});

test("a tidy codebase: tokens, two curves, reduced motion handled, nothing to flag", () => {
  const r = scan("clean");
  assert.deepEqual(r.findings, [], "linear on an opacity-only transition is not flagged");
  assert.deepEqual(r.system, []);
  assert.equal(r.reducedMotion.css, 1);
  assert.equal(r.totals.literalDurations, 0);
  assert.ok(r.totals.tokenDurations >= 4);
});

test("Tailwind utilities inside @apply in a stylesheet are counted, and plain CSS keywords are not counted twice", () => {
  const r = scan("apply");
  assert.ok(rules(r).includes("transition-all") && rules(r).includes("long-transition") && rules(r).includes("ease-in"));
  assert.ok(r.durations.some((d) => d.ms === 700));
  assert.equal(r.easings.find((e) => e.easing === "ease-in-out").count, 1, "the CSS declaration is counted once");
  assert.equal(r.findings.find((f) => f.rule === "transition-all").line, 2);
});

test("transitions written as longhand properties count as motion", () => {
  const r = scan("longhand");
  assert.equal(r.totals.transitions, 1);
  assert.ok(rules(r).includes("long-transition") && rules(r).includes("ease-in"));
  assert.deepEqual(r.system.map((s) => s.rule), ["no-reduced-motion"]);
});

test("inline style strings and library durations are read in the right units", () => {
  const r = scan("inline");
  const inline = r.findings.filter((f) => f.file === "Inline.tsx").map((f) => f.rule);
  assert.ok(inline.includes("transition-all") && inline.includes("layout-property"), "quoted values keep their first token");
  assert.ok(r.durations.some((d) => d.ms === 30000), "30 in a Motion file is thirty seconds");
  assert.ok(r.durations.some((d) => d.ms === 8) && !r.durations.some((d) => d.ms === 8000), "8 in a Web Animations call is eight milliseconds");
});

test("Tailwind v4 variable-backed utilities count as tokens", () => {
  const r = scan("tw4");
  assert.equal(r.totals.tokenDurations, 1);
  assert.equal(r.totals.literalDurations, 0);
  assert.deepEqual(r.easings.map((e) => e.easing), ["var(--ease-out)"]);
});

test("duration tokens are recognised by their place in a shorthand, whatever they are called", () => {
  const r = scan("tokens");
  assert.equal(r.totals.tokenDurations, 3, "one per transition: --motion-base, --t2 and --quick");
  assert.equal(r.totals.literalDurations, 0);
  assert.deepEqual(r.easings.map((e) => e.easing).sort(), ["var(--ease-out)", "var(--snap)"]);
  assert.ok(!r.system.some((x) => x.rule === "no-tokens"));
});

test("a folder with no motion says so and exits cleanly", () => {
  const out = execFileSync(process.execPath, [path.join(here, "../scripts/motion-scan.mjs"), path.join(here, "../agents")], { encoding: "utf8" });
  assert.match(out, /No motion found/);
});

test("a comment that mentions reduced motion does not count as handling it", () => {
  const r = scan("comment");
  assert.deepEqual(r.reducedMotion, { css: 0, tailwind: 0, js: 0 });
  assert.ok(r.system.some((s) => s.rule === "no-reduced-motion"));
});

test("Tailwind transitions with a bracketed property list are counted and checked", () => {
  const r = scan("arbitrary");
  assert.equal(r.totals.transitions, 2);
  assert.deepEqual(r.properties.map((p) => p.property).sort(), ["height", "opacity", "transform"]);
  assert.ok(r.findings.some((f) => f.rule === "layout-property" && f.line === 3));
  assert.ok(r.system.some((s) => s.rule === "no-reduced-motion"));
});

test("a transition shorthand that names no property is read as all", () => {
  const r = scan("shorthand");
  const all = r.findings.filter((f) => f.rule === "transition-all").map((f) => f.line);
  assert.deepEqual(all, [1, 3], "the unnamed variable on line 2 might be the property, so it is not assumed");
});

test("commented-out motion is not counted", () => {
  const r = scan("commented");
  assert.equal(r.totals.transitions + r.totals.animations, 0);
  assert.deepEqual(r.durations, []);
  assert.deepEqual(r.findings, []);
  assert.deepEqual(r.system, []);
});

test("react-spring durations are read as milliseconds", () => {
  const r = scan("react-spring");
  assert.deepEqual(r.durations.map((d) => d.ms), [250]);
  assert.ok(!rules(r).includes("long-transition"));
});

test("a longhand duration that comes from a token still counts as motion", () => {
  const r = scan("token-longhand");
  assert.equal(r.totals.transitions, 1);
  assert.equal(r.totals.animations, 1);
  assert.equal(r.totals.tokenDurations, 2);
  assert.ok(r.system.some((s) => s.rule === "no-reduced-motion"));
});

test("a file that mixes Motion and element.animate() reads each duration in its own unit", () => {
  const r = scan("mixed-units");
  assert.deepEqual(r.durations.map((d) => d.ms).sort((a, b) => a - b), [200, 300]);
  assert.ok(!rules(r).includes("long-transition"));
});

test("a transition chosen by a JavaScript condition is read from its strings, not from the condition", () => {
  const r = scan("inline-style");
  const props = r.properties.map((p) => p.property);
  assert.ok(!props.includes("dragging"), "the variable in the condition is not an animated property");
  assert.deepEqual(props.sort(), ["opacity", "transform"]);
  assert.deepEqual(r.durations.map((d) => d.ms).sort((a, b) => a - b), [180, 220]);
  assert.ok(r.easings.some((e) => e.easing === "cubic-bezier(.2,.8,.2,1)"));
});

test("durations that only loop are not counted as sprawl, and one declaration is listed once per rule", () => {
  const r = scan("loops");
  assert.ok(!r.system.some((s) => s.rule === "duration-sprawl"), "three state durations and five loops are not sprawl");
  assert.equal(r.findings.filter((f) => f.rule === "long-transition").length, 1, "three properties on one line are one place to look");
  assert.equal(r.findings.filter((f) => f.rule === "infinite").length, 5);
});

test("a hand-written spring is listed to check by eye, not counted as a library spring", () => {
  const r = scan("handwritten-spring");
  assert.equal(r.springs.length, 0, "not a confident count");
  assert.equal(r.totals.handWrittenSprings, 1);
  const f = r.findings.find((x) => x.rule === "hand-written-spring");
  assert.ok(f, "listed");
  assert.equal(f.file, "drag.js");
  assert.equal(f.level, "check");
  assert.match(f.why, /Check by eye/);
  const text = execFileSync(process.execPath, [path.join(here, "../scripts/motion-scan.mjs"), path.join(here, "fixtures", "handwritten-spring")], { encoding: "utf8" });
  assert.match(text, /0 springs \(plus 1 hand-written, check by eye\)/);
});

test("a library spring is counted once and is not also called hand-written", () => {
  const r = scan("library-spring");
  assert.equal(r.springs.length, 1);
  assert.equal(r.totals.handWrittenSprings, 0);
  assert.ok(!rules(r).includes("hand-written-spring"));
});
