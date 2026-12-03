import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { parse, toHex, cssOklch, contrast, fix, ramp, neutrals, inSrgb, inP3, maxChroma, simulate, merged, KINDS, difference, literals, scan, over } from "../scripts/colour.mjs";

const lch = (text) => parse(text).lch;
const near = (a, b, tolerance) => assert.ok(Math.abs(a - b) <= tolerance, `${a} is not within ${tolerance} of ${b}`);

test("known colours land on their published OKLCH values", () => {
  // CSS Color 4's own examples: red is oklch(62.8% 0.2577 29.23), blue oklch(45.2% 0.3132 264.05).
  const red = lch("#ff0000");
  near(red[0], 0.628, 0.001); near(red[1], 0.2577, 0.001); near(red[2], 29.23, 0.05);
  const blue = lch("blue");
  near(blue[0], 0.452, 0.001); near(blue[1], 0.3132, 0.001); near(blue[2], 264.05, 0.05);
  assert.equal(cssOklch(lch("white")), "oklch(100% 0 0)");
  assert.equal(cssOklch(lch("#000")), "oklch(0% 0 0)");
});

test("every notation of one colour reads as the same colour", () => {
  for (const text of ["#336699", "#369", "rgb(51, 102, 153)", "rgb(51 102 153 / 1)", "rgb(20% 40% 60%)", "hsl(210, 50%, 40%)", "hsl(210deg 50% 40%)", "#336699ff"]) assert.equal(toHex(lch(text)), "#336699", text);
  assert.equal(parse("#33669980").alpha.toFixed(2), "0.50");
  assert.equal(parse("rgb(0 0 0 / 25%)").alpha, 0.25);
  // A round trip through oklch() text.
  assert.equal(toHex(lch(cssOklch(lch("#336699")))), "#336699");
});

test("what is not a plain colour is refused, not guessed", () => {
  for (const text of ["var(--brand)", "color-mix(in oklch, red, blue)", "linear-gradient(red, blue)", "#12", "#12345", "rgb(a b c)", "notacolour", "color(rec2020 1 0 0)"]) assert.equal(parse(text), null, text);
});

test("a colour only a wide-colour screen can show is reported and brought inside sRGB without changing hue", () => {
  const vivid = lch("color(display-p3 0 1 0)");
  assert.equal(inSrgb(vivid), false);
  assert.equal(inP3(vivid), true);
  const shown = lch(toHex(vivid));
  assert.equal(inSrgb(shown), true);
  near(shown[0], vivid[0], 0.01);
  near(shown[2], vivid[2], 3);
  assert.ok(shown[1] < vivid[1]);
  assert.equal(inP3([0.7, 0.45, 145]), false);
  // sRGB's own corners are exactly on the edge.
  near(maxChroma(lch("#ff0000")[0], lch("#ff0000")[2]), lch("#ff0000")[1], 0.002);
});

test("contrast matches WCAG's well-known thresholds and rounds down", () => {
  assert.equal(Math.round(contrast(lch("#000"), lch("#fff"))), 21);
  assert.ok(contrast(lch("#767676"), lch("#fff")) >= 4.5);
  assert.ok(contrast(lch("#777777"), lch("#fff")) < 4.5);
  assert.equal(contrast(lch("#123456"), lch("#123456")), 1);
});

test("fix finds the nearest lightness that passes and keeps the hue", () => {
  const text = lch("#8aa0ff"), white = lch("#fff");
  const got = fix(text, white, 4.5);
  assert.ok(contrast(got.lch, white) >= 4.5);
  assert.ok(contrast(got.lch, white) < 4.7, "it stops at the bar; it does not jump to black");
  near(got.lch[2], text[2], 0.5);
  assert.ok(got.lch[0] < text[0]);
  // On a dark background it goes lighter instead.
  const onDark = fix(lch("#3b4a8a"), lch("#0b0c12"), 4.5);
  assert.ok(onDark.lch[0] > lch("#3b4a8a")[0]);
  assert.ok(contrast(onDark.lch, lch("#0b0c12")) >= 4.5);
  // Already passing: untouched.
  assert.equal(fix(lch("#000"), white).moved, 0);
  // Mid-grey behind and an impossible bar: says so.
  assert.equal(fix(lch("#888"), lch("#777"), 7), null);
});

test("a ramp steps lightness evenly, keeps the source colour, and never leaves sRGB", () => {
  const source = lch("#4f46e5");
  const scale = ramp(source, 11);
  assert.deepEqual(scale.map((s) => s.step), [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950]);
  const kept = scale.filter((s) => s.source);
  assert.equal(kept.length, 1);
  assert.equal(toHex(kept[0].lch), "#4f46e5");
  const others = scale.filter((s) => !s.source).map((s) => s.lch[0]);
  for (let i = 1; i < others.length; i += 1) assert.ok(others[i] < others[i - 1]);
  const gaps = scale.map((s, i) => (i ? scale[i - 1].lch[0] - s.lch[0] : null)).slice(1);
  for (const gap of gaps) near(gap, 0.0775, 0.02);
  for (const s of scale) { assert.ok(inSrgb(s.lch), `step ${s.step}`); near(s.lch[2], source[2], 0.01); }
  // A grey stays grey.
  for (const s of ramp(lch("#808080"), 9)) assert.ok(s.lch[1] < 0.001);
  assert.equal(ramp(source, 9).length, 9);
});

test("neutrals lean toward the accent and stay nearly grey", () => {
  const scale = neutrals(lch("#4f46e5"));
  for (const s of scale) { assert.ok(s.lch[1] <= 0.0121); near(s.lch[2], lch("#4f46e5")[2], 0.01); assert.ok(inSrgb(s.lch)); }
  assert.ok(contrast(scale.at(-1).lch, scale[0].lch) > 12, "the ends are far enough apart for body text");
});

test("red and green status colours merge for green-blind people and are reported", () => {
  const found = merged([lch("#d32f2f"), lch("#388e3c"), lch("#1976d2")]);
  const redGreen = found.find((f) => f.a === 0 && f.b === 1 && f.kind.startsWith("green-blind"));
  assert.ok(redGreen, "red and green are flagged for deuteranopia");
  assert.ok(redGreen.seen < redGreen.normal / 3);
  assert.equal(found.some((f) => f.a === 0 && f.b === 2), false, "red and blue stay apart");
  // Blue and orange is the pair commonly recommended as safe.
  assert.deepEqual(merged([lch("#0072b2"), lch("#e69f00")]), []);
  // Two near-identical colours are flagged for everyone.
  assert.equal(merged([lch("#336699"), lch("#346799")])[0].kind, "everyone");
});

test("simulation leaves greys alone and keeps colours on screen", () => {
  for (const kind of KINDS) {
    assert.ok(difference(simulate(lch("#808080"), kind), lch("#808080")) < 0.005, kind);
    assert.ok(inSrgb(simulate(lch("#ff0000"), kind)));
  }
});

test("literals finds colours in styles and only quoted or bracketed hex in code", () => {
  const css = literals(":root { --brand: #4F46E5; }\n.a { color: rgb(0 0 0 / .5); background: var(--brand) }\n#abc { margin: 0 }", true);
  assert.deepEqual(css.map((c) => [c.value, c.line, c.token]), [["#4f46e5", 1, "--brand"], ["rgb(0 0 0 / .5)", 2, null], ["#abc", 3, null]]);
  const code = literals("// fixes #123 and #abcdef\nconst a = '#fff'; const cls = \"bg-[#1a2b3c] p-2\"; go(el, `#00f`)", false);
  assert.deepEqual(code.map((c) => c.value), ["#fff", "#1a2b3c", "#00f"]);
  assert.deepEqual(literals(".x{color:#1234567}", true), []);
});

test("scan groups values that look the same and counts named and raw uses", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "keen-colour-"));
  fs.mkdirSync(path.join(dir, "node_modules/x"), { recursive: true });
  fs.writeFileSync(path.join(dir, "node_modules/x/a.css"), ".a{color:#123456}");
  fs.writeFileSync(path.join(dir, "tokens.css"), ":root {\n  --ink: #111827;\n  --paper: #ffffff;\n}\n");
  fs.writeFileSync(path.join(dir, "card.css"), ".card { color: #111827; border-color: rgb(17, 24, 39); background: #FFF; }\n.x { color: #121828 }\n.y { color: tomato }");
  fs.writeFileSync(path.join(dir, "Button.tsx"), "export const B = () => <b style={{ color: '#e11d48' }} className=\"text-[#111827]\" />;");
  const got = scan(dir);
  assert.equal(got.files, 3);
  assert.equal(got.uses, 8);
  assert.equal(got.named, 2);
  assert.equal(got.raw, 6);
  assert.equal(got.looks, 3);
  const ink = got.groups[0];
  assert.equal(ink.hex, "#111827");
  assert.equal(ink.uses, 5);
  assert.deepEqual(ink.tokens, ["--ink"]);
  assert.ok(Object.keys(ink.values).includes("rgb(17, 24, 39)") && Object.keys(ink.values).includes("#121828"));
  fs.rmSync(dir, { recursive: true, force: true });
});

test("see-through text is measured as it is drawn over its background", () => {
  const white = parse("white").lch;
  const faint = over(parse("rgb(0 0 0 / 20%)"), white);
  assert.equal(toHex(faint), "#cccccc");
  assert.ok(contrast(faint, white) < 1.7);
  assert.equal(toHex(over(parse("#336699"), white)), "#336699");
});
