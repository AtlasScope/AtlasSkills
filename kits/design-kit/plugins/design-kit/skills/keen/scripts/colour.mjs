#!/usr/bin/env node
// Colour instrument. Answers colour questions with arithmetic so nobody has to guess: what a colour is in
// every notation, whether a screen can show it, whether text on it can be read, the nearest colour that can,
// an even scale built from one colour, which colours people with colour-blindness cannot tell apart, and how
// many different colours a project's source really uses. It reads; it never edits a file.
//
//   node colour.mjs show <colour>                         every notation, and which screens can show it
//   node colour.mjs contrast <text> <behind>              the ratio and what it is enough for
//   node colour.mjs fix <text> <behind> [--min 4.5]       the nearest lightness of <text> that passes, same hue
//   node colour.mjs ramp <colour> [--steps 11] [--name brand] [--css | --json]
//   node colour.mjs neutrals <accent> [--steps 11] [--tint 0.012] [--css | --json]
//   node colour.mjs matrix <colour> <colour> ...          every pair's ratio
//   node colour.mjs blind <colour> <colour> ...           pairs that merge for colour-blind people
//   node colour.mjs scan <folder or file> [--json]        the colours written in source, grouped by look
//
// A colour is anything CSS accepts in these forms: #rgb, #rrggbb, #rrggbbaa, rgb(), hsl(), oklch(), oklab(),
// color(display-p3 r g b), or a CSS colour name. Quote anything with spaces or brackets.
//
// Sources. sRGB and Display P3 conversions and the OKLab matrices: CSS Color Module Level 4 (W3C), which
// takes OKLab from Björn Ottosson, "A perceptual color space for image processing" (2020). Contrast: WCAG
// 2.2, relative luminance and success criteria 1.4.3 and 1.4.11. Colour-blindness: Machado, Oliveira and
// Fernandes, "A Physiologically-based Model for Simulation of Color Vision Deficiency" (IEEE TVCG, 2009),
// the full-severity matrices, applied to linear light. Difference between two colours: straight-line
// distance in OKLab, which CSS Color 4 uses as deltaEOK.

import fs from "node:fs";
import path from "node:path";
import { realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const toLinear = (c) => (Math.abs(c) <= 0.04045 ? c / 12.92 : Math.sign(c) * ((Math.abs(c) + 0.055) / 1.055) ** 2.4);
const toGamma = (c) => (Math.abs(c) <= 0.0031308 ? 12.92 * c : Math.sign(c) * (1.055 * Math.abs(c) ** (1 / 2.4) - 0.055));
const mul = (m, v) => m.map((row) => row[0] * v[0] + row[1] * v[1] + row[2] * v[2]);

const SRGB_TO_P3 = [[0.8224621, 0.177538, 0], [0.0331941, 0.9668058, 0], [0.0170827, 0.0723974, 0.9105199]];
const P3_TO_SRGB = [[1.2249401, -0.2249404, 0], [-0.0420569, 1.0420571, 0], [-0.0196376, -0.0786361, 1.0982735]];

/** Linear-light sRGB (may be outside 0 to 1) to OKLab. */
export function linearToOklab([r, g, b]) {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}

/** OKLab to linear-light sRGB (may be outside 0 to 1). */
export function oklabToLinear([L, a, b]) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
}

const labToLch = ([L, a, b]) => {
  const C = Math.hypot(a, b);
  return [L, C, C < 1e-5 ? 0 : ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360];
};
const lchToLab = ([L, C, H]) => [L, C * Math.cos((H * Math.PI) / 180), C * Math.sin((H * Math.PI) / 180)];

const EPS = 0.0005;
const fits = (rgb) => rgb.every((v) => v >= -EPS && v <= 1 + EPS);
/** True when an OKLCH colour can be shown on an sRGB screen. */
export const inSrgb = (lch) => fits(oklabToLinear(lchToLab(lch)));
/** True when an OKLCH colour can be shown on a Display P3 screen (recent phones and laptops). */
export const inP3 = (lch) => fits(mul(SRGB_TO_P3, oklabToLinear(lchToLab(lch))));

/** The most chroma an sRGB (or P3) screen can show at this lightness and hue. */
export function maxChroma(L, H, test = inSrgb) {
  let lo = 0, hi = 0.5;
  for (let i = 0; i < 24; i += 1) { const mid = (lo + hi) / 2; if (test([L, mid, H])) lo = mid; else hi = mid; }
  return lo;
}

/** Brings a colour inside sRGB by giving up chroma and keeping its lightness and hue. */
export function toSrgbGamut([L, C, H]) {
  if (inSrgb([L, C, H])) return [L, C, H];
  return [L, Math.min(C, maxChroma(L, H)), H];
}

const NAMES = "aliceblue f0f8ff antiquewhite faebd7 aqua 00ffff aquamarine 7fffd4 azure f0ffff beige f5f5dc bisque ffe4c4 black 000000 blanchedalmond ffebcd blue 0000ff blueviolet 8a2be2 brown a52a2a burlywood deb887 cadetblue 5f9ea0 chartreuse 7fff00 chocolate d2691e coral ff7f50 cornflowerblue 6495ed cornsilk fff8dc crimson dc143c cyan 00ffff darkblue 00008b darkcyan 008b8b darkgoldenrod b8860b darkgray a9a9a9 darkgreen 006400 darkgrey a9a9a9 darkkhaki bdb76b darkmagenta 8b008b darkolivegreen 556b2f darkorange ff8c00 darkorchid 9932cc darkred 8b0000 darksalmon e9967a darkseagreen 8fbc8f darkslateblue 483d8b darkslategray 2f4f4f darkslategrey 2f4f4f darkturquoise 00ced1 darkviolet 9400d3 deeppink ff1493 deepskyblue 00bfff dimgray 696969 dimgrey 696969 dodgerblue 1e90ff firebrick b22222 floralwhite fffaf0 forestgreen 228b22 fuchsia ff00ff gainsboro dcdcdc ghostwhite f8f8ff gold ffd700 goldenrod daa520 gray 808080 green 008000 greenyellow adff2f grey 808080 honeydew f0fff0 hotpink ff69b4 indianred cd5c5c indigo 4b0082 ivory fffff0 khaki f0e68c lavender e6e6fa lavenderblush fff0f5 lawngreen 7cfc00 lemonchiffon fffacd lightblue add8e6 lightcoral f08080 lightcyan e0ffff lightgoldenrodyellow fafad2 lightgray d3d3d3 lightgreen 90ee90 lightgrey d3d3d3 lightpink ffb6c1 lightsalmon ffa07a lightseagreen 20b2aa lightskyblue 87cefa lightslategray 778899 lightslategrey 778899 lightsteelblue b0c4de lightyellow ffffe0 lime 00ff00 limegreen 32cd32 linen faf0e6 magenta ff00ff maroon 800000 mediumaquamarine 66cdaa mediumblue 0000cd mediumorchid ba55d3 mediumpurple 9370db mediumseagreen 3cb371 mediumslateblue 7b68ee mediumspringgreen 00fa9a mediumturquoise 48d1cc mediumvioletred c71585 midnightblue 191970 mintcream f5fffa mistyrose ffe4e1 moccasin ffe4b5 navajowhite ffdead navy 000080 oldlace fdf5e6 olive 808000 olivedrab 6b8e23 orange ffa500 orangered ff4500 orchid da70d6 palegoldenrod eee8aa palegreen 98fb98 paleturquoise afeeee palevioletred db7093 papayawhip ffefd5 peachpuff ffdab9 peru cd853f pink ffc0cb plum dda0dd powderblue b0e0e6 purple 800080 rebeccapurple 663399 red ff0000 rosybrown bc8f8f royalblue 4169e1 saddlebrown 8b4513 salmon fa8072 sandybrown f4a460 seagreen 2e8b57 seashell fff5ee sienna a0522d silver c0c0c0 skyblue 87ceeb slateblue 6a5acd slategray 708090 slategrey 708090 snow fffafa springgreen 00ff7f steelblue 4682b4 tan d2b48c teal 008080 thistle d8bfd8 tomato ff6347 turquoise 40e0d0 violet ee82ee wheat f5deb3 white ffffff whitesmoke f5f5f5 yellow ffff00 yellowgreen 9acd32".split(" ");
const NAMED = new Map();
for (let i = 0; i < NAMES.length; i += 2) NAMED.set(NAMES[i], NAMES[i + 1]);

const num = (t, scale = 1) => (t.endsWith("%") ? (parseFloat(t) / 100) * scale : parseFloat(t));
const angle = (t) => {
  const v = parseFloat(t);
  if (t.endsWith("turn")) return v * 360;
  if (t.endsWith("grad")) return v * 0.9;
  if (t.endsWith("rad")) return (v * 180) / Math.PI;
  return v;
};
const hslToRgb = (h, s, l) => {
  const f = (n) => { const k = (n + h / 30) % 12; return l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)); };
  return [f(0), f(8), f(4)];
};

/**
 * Reads a CSS colour. Returns { lch: [L, C, H], alpha } with the colour in OKLCH, or null when the text is
 * not a colour this tool reads (a variable, a gradient, color-mix and so on).
 */
export function parse(input) {
  const text = String(input).trim().toLowerCase();
  const fromRgb = (rgb, alpha = 1) => ({ lch: labToLch(linearToOklab(rgb.map(toLinear))), alpha });
  let hex = NAMED.get(text);
  if (!hex && /^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/.test(text)) hex = text.slice(1);
  if (hex) {
    if (hex.length <= 4) hex = [...hex].map((c) => c + c).join("");
    const v = [0, 2, 4, 6].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
    return fromRgb(v.slice(0, 3), hex.length === 8 ? v[3] : 1);
  }
  if (text === "transparent") return fromRgb([0, 0, 0], 0);
  const call = text.match(/^([a-z]+)\((.*)\)$/);
  if (!call) return null;
  const parts = call[2].replace(/[,/]/g, " ").trim().split(/\s+/);
  const fn = call[1];
  if ((fn === "color" && parts[0] !== "display-p3") || parts.some((p) => p !== "none" && p !== "display-p3" && Number.isNaN(parseFloat(p)))) return null;
  const p = parts.map((x) => (x === "none" ? "0" : x));
  const alphaOf = (t) => (t === undefined ? 1 : clamp(num(t)));
  if (fn === "rgb" || fn === "rgba") { if (p.length < 3) return null; return fromRgb(p.slice(0, 3).map((t) => (t.endsWith("%") ? parseFloat(t) / 100 : parseFloat(t) / 255)), alphaOf(p[3])); }
  if (fn === "hsl" || fn === "hsla") { if (p.length < 3) return null; return fromRgb(hslToRgb(((angle(p[0]) % 360) + 360) % 360, clamp(parseFloat(p[1]) / 100), clamp(parseFloat(p[2]) / 100)), alphaOf(p[3])); }
  if (fn === "oklch") { if (p.length < 3) return null; return { lch: [clamp(num(p[0])), Math.max(0, num(p[1], 0.4)), ((angle(p[2]) % 360) + 360) % 360], alpha: alphaOf(p[3]) }; }
  if (fn === "oklab") { if (p.length < 3) return null; return { lch: labToLch([clamp(num(p[0])), num(p[1], 0.4), num(p[2], 0.4)]), alpha: alphaOf(p[3]) }; }
  if (fn === "color") { if (p.length < 4) return null; return { lch: labToLch(linearToOklab(mul(P3_TO_SRGB, p.slice(1, 4).map((t) => toLinear(num(t)))))), alpha: alphaOf(p[4]) }; }
  return null;
}

/** OKLCH to sRGB channels 0 to 1, after bringing the colour inside sRGB. */
export const toRgb = (lch) => oklabToLinear(lchToLab(toSrgbGamut(lch))).map((v) => clamp(toGamma(v)));
export const toHex = (lch) => "#" + toRgb(lch).map((v) => Math.round(v * 255).toString(16).padStart(2, "0")).join("");
const round = (v, d) => Number(v.toFixed(d));
/** OKLCH written the way CSS reads it. Greys carry hue 0. */
export const cssOklch = ([L, C, H]) => `oklch(${round(L * 100, 1)}% ${round(C, 3)} ${C < 0.0005 ? 0 : round(H, 1)})`;

/** WCAG 2.2 relative luminance of an OKLCH colour as an sRGB screen shows it. */
export function luminance(lch) {
  const [r, g, b] = toRgb(lch).map((v) => Math.round(v * 255) / 255).map(toLinear);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
/** WCAG 2.2 contrast ratio, 1 to 21, as shown on an sRGB screen (hex rounding included). */
export function contrast(a, b) {
  const x = luminance(a), y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
/** A colour with alpha as it is drawn over a solid one: mixed channel by channel in sRGB, as browsers do. */
export function over({ lch, alpha = 1 }, behind) {
  if (alpha >= 1) return lch;
  const top = toRgb(lch), under = toRgb(behind);
  return labToLch(linearToOklab(top.map((v, i) => toLinear(v * alpha + under[i] * (1 - alpha)))));
}
// Rounded down, so 4.49 never reads as 4.5.
const shown = (ratio) => (Math.floor(ratio * 100) / 100).toFixed(2);

/** Straight-line distance in OKLab. About 0.02 is the smallest difference most people notice side by side. */
export function difference(a, b) {
  const [l1, a1, b1] = lchToLab(a), [l2, a2, b2] = lchToLab(b);
  return Math.hypot(l1 - l2, a1 - a2, b1 - b2);
}

/**
 * The nearest lightness of `text` that reaches `min` against `behind`, keeping hue and as much chroma as
 * the screen can show. Returns null when no lightness can (the background is mid-grey and the bar is high).
 */
export function fix(text, behind, min = 4.5) {
  if (contrast(text, behind) >= min) return { lch: text, moved: 0 };
  const at = (L) => toSrgbGamut([L, text[1], text[2]]);
  let best = null;
  for (const dir of [-1, 1]) {
    const end = dir < 0 ? 0 : 1;
    if (contrast(at(end), behind) < min) continue;
    let near = text[0], far = end;
    for (let i = 0; i < 30; i += 1) { const mid = (near + far) / 2; if (contrast(at(mid), behind) >= min) far = mid; else near = mid; }
    const moved = Math.abs(far - text[0]);
    if (!best || moved < best.moved) best = { lch: at(far), moved };
  }
  return best;
}

const evenly = (from, to, n) => Array.from({ length: n }, (_, i) => from + ((to - from) * i) / (n - 1));
const stepNames = (n) => (n === 11 ? [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950] : Array.from({ length: n }, (_, i) => (i + 1) * 100));

/**
 * A scale from one colour. Lightness steps evenly from near white to near black. Each step takes the same
 * share of the chroma the screen can show at that lightness as the source colour takes at its own, so the
 * scale keeps one character from end to end and never asks for a colour that cannot be shown. The step
 * nearest the source in lightness is the source itself.
 */
export function ramp(source, steps = 11, { lightest = 0.975, darkest = 0.2 } = {}) {
  const [L0, C0, H] = toSrgbGamut(source);
  const share = C0 < 0.0005 ? 0 : Math.min(1, C0 / Math.max(maxChroma(L0, H), 1e-6));
  const names = stepNames(steps);
  const out = evenly(lightest, darkest, steps).map((L, i) => ({ step: names[i], lch: [L, share * maxChroma(L, H), H], source: false }));
  let nearest = 0;
  out.forEach((s, i) => { if (Math.abs(s.lch[0] - L0) < Math.abs(out[nearest].lch[0] - L0)) nearest = i; });
  out[nearest] = { step: out[nearest].step, lch: [L0, C0, H], source: true };
  return out;
}

/** Greys leaning slightly toward the accent's hue, so neutrals and accent sit together. */
export function neutrals(accent, steps = 11, tint = 0.012) {
  const names = stepNames(steps);
  return evenly(0.985, 0.17, steps).map((L, i) => ({ step: names[i], lch: [L, Math.min(tint, maxChroma(L, accent[2])), accent[2]], source: false }));
}

const MACHADO = {
  "red-blind (protanopia, about 1 man in 100)": [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
  "green-blind (deuteranopia, about 1 man in 100; the milder green-weak form about 5 in 100)": [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]],
  "blue-blind (tritanopia, rare)": [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.3039]],
};
export const KINDS = Object.keys(MACHADO);
/** A colour as a person with one kind of colour-blindness sees it. */
export function simulate(lch, kind) {
  const lin = mul(MACHADO[kind], oklabToLinear(lchToLab(toSrgbGamut(lch))).map((v) => clamp(v))).map((v) => clamp(v));
  return labToLch(linearToOklab(lin));
}

/**
 * Pairs that people with normal colour vision tell apart easily and people with one kind of colour-blindness
 * do not: a clear difference (0.1 or more in OKLab) that falls under 0.06, or loses more than two thirds.
 */
export function merged(colours) {
  const out = [];
  for (let i = 0; i < colours.length; i += 1) for (let j = i + 1; j < colours.length; j += 1) {
    const normal = difference(colours[i], colours[j]);
    if (normal < 0.1) { out.push({ a: i, b: j, kind: "everyone", normal, seen: normal }); continue; }
    for (const kind of KINDS) {
      const seen = difference(simulate(colours[i], kind), simulate(colours[j], kind));
      if (seen < 0.06 || seen < normal / 3) out.push({ a: i, b: j, kind, normal, seen });
    }
  }
  return out;
}

const SKIP_DIRS = new Set(["node_modules", ".git", "dist", "build", "out", ".next", ".nuxt", ".svelte-kit", ".turbo", ".vercel", "coverage", "vendor", ".cache", "DerivedData", "Pods"]);
const STYLE_EXT = new Set([".css", ".scss", ".sass", ".less", ".styl", ".pcss"]);
const CODE_EXT = new Set([".html", ".htm", ".vue", ".svelte", ".astro", ".js", ".jsx", ".ts", ".tsx", ".mjs", ".cjs", ".mdx", ".swift", ".kt", ".xml"]);
const LITERAL = /#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})(?![0-9a-z_-])|(?:rgba?|hsla?|oklch|oklab)\([^()]{3,60}\)|color\(display-p3[^()]{5,60}\)/gi;

/** Every colour literal in a piece of source text, with its line. In code files a hex must sit in a string or brackets. */
export function literals(text, isStyle) {
  const out = [];
  const lineStarts = [0];
  for (let i = 0; i < text.length; i += 1) if (text[i] === "\n") lineStarts.push(i + 1);
  const lineOf = (index) => { let lo = 0, hi = lineStarts.length - 1; while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (lineStarts[mid] <= index) lo = mid; else hi = mid - 1; } return lo + 1; };
  for (const m of text.matchAll(LITERAL)) {
    const before = text[m.index - 1] || " ";
    if (m[0][0] === "#") {
      if (/[0-9a-z_&-]/i.test(before)) continue;
      if (!isStyle && !/['"`[]/.test(before)) continue;
    } else if (/[a-z0-9_-]/i.test(before)) continue;
    const parsed = parse(m[0]);
    if (!parsed) continue;
    const lineText = text.slice(lineStarts[lineOf(m.index) - 1], text.indexOf("\n", m.index) === -1 ? text.length : text.indexOf("\n", m.index));
    const named = lineText.slice(0, m.index - lineStarts[lineOf(m.index) - 1]).match(/(--[\w-]+)\s*:\s*[^;]*$/);
    out.push({ value: m[0].toLowerCase().replace(/\s+/g, " "), line: lineOf(m.index), token: named ? named[1] : null, ...parsed });
  }
  return out;
}

function* walk(target) {
  const stat = fs.statSync(target);
  if (stat.isFile()) { yield target; return; }
  for (const entry of fs.readdirSync(target, { withFileTypes: true })) {
    if (entry.name.startsWith(".") && entry.name !== ".storybook") continue;
    const full = path.join(target, entry.name);
    if (entry.isDirectory()) { if (!SKIP_DIRS.has(entry.name)) yield* walk(full); } else if (entry.isFile()) yield full;
  }
}

/**
 * The colours written in a project's source. Values that look the same (under 0.01 apart in OKLab, about half the
 * smallest difference people notice, with the same alpha) are one group. `tokens` counts values given a custom-property name; `raw` counts the rest.
 */
export function scan(target) {
  const root = fs.statSync(target).isDirectory() ? target : path.dirname(target);
  const uses = [];
  let files = 0;
  for (const file of walk(target)) {
    const ext = path.extname(file).toLowerCase();
    const isStyle = STYLE_EXT.has(ext);
    if (!isStyle && !CODE_EXT.has(ext)) continue;
    if (/\.min\.(js|css)$/.test(file) || fs.statSync(file).size > 1_500_000) continue;
    files += 1;
    for (const hit of literals(fs.readFileSync(file, "utf8"), isStyle)) uses.push({ ...hit, file: path.relative(root, file) || path.basename(file) });
  }
  const groups = [];
  for (const use of uses) {
    let group = groups.find((g) => Math.abs(g.alpha - use.alpha) < 0.011 && difference(g.lch, use.lch) < 0.01);
    if (!group) { group = { lch: use.lch, alpha: use.alpha, uses: 0, values: new Map(), tokens: new Set(), places: [] }; groups.push(group); }
    group.uses += 1;
    group.values.set(use.value, (group.values.get(use.value) || 0) + 1);
    if (use.token) group.tokens.add(use.token);
    if (group.places.length < 5) group.places.push(`${use.file}:${use.line}`);
  }
  groups.sort((a, b) => b.uses - a.uses);
  return {
    files,
    uses: uses.length,
    written: new Set(uses.map((u) => u.value)).size,
    looks: groups.length,
    named: uses.filter((u) => u.token).length,
    raw: uses.filter((u) => !u.token).length,
    groups: groups.map((g) => ({ hex: toHex(g.lch), oklch: cssOklch(g.lch), alpha: round(g.alpha, 2), uses: g.uses, values: Object.fromEntries([...g.values].sort((a, b) => b[1] - a[1])), tokens: [...g.tokens], places: g.places })),
  };
}

// ---- command line ----

const describe = (lch) => `${toHex(lch)}  ${cssOklch(lch)}`;
function need(text) {
  const c = parse(text);
  if (!c) { console.error(`Not a colour this tool reads: ${text}`); process.exit(2); }
  return c.lch;
}
// A see-through text colour is measured as it is drawn: mixed into what is behind it. A see-through
// background has no answer without knowing what is under it, so it is refused.
function pair(textArg, behindArg) {
  const text = parse(textArg), behind = parse(behindArg);
  for (const [c, arg] of [[text, textArg], [behind, behindArg]]) if (!c) { console.error(`Not a colour this tool reads: ${arg}`); process.exit(2); }
  if (behind.alpha < 1) { console.error(`${behindArg} is see-through, so what it looks like depends on what is under it. Give the solid colour the eye ends up seeing.`); process.exit(2); }
  return { text: over(text, behind.lch), behind: behind.lch, mixed: text.alpha < 1 };
}
const flag = (args, name, fallback) => { const i = args.indexOf(name); return i === -1 ? fallback : args[i + 1]; };
const positional = (args) => args.filter((a, i) => !a.startsWith("--") && !(args[i - 1] || "").match(/^--(steps|name|min|tint)$/));

function printScale(scale, name, args) {
  if (args.includes("--json")) { console.log(JSON.stringify(scale.map((s) => ({ step: s.step, hex: toHex(s.lch), oklch: cssOklch(s.lch), source: s.source, onWhite: round(contrast(s.lch, [1, 0, 0]), 2), onBlack: round(contrast(s.lch, [0, 0, 0]), 2) })), null, 2)); return; }
  if (args.includes("--css")) { for (const s of scale) console.log(`  --${name}-${s.step}: ${cssOklch(s.lch)}; /* ${toHex(s.lch)} */`); return; }
  console.log("step  hex      oklch                        on white  on black");
  for (const s of scale) console.log(`${String(s.step).padEnd(5)} ${toHex(s.lch)}  ${cssOklch(s.lch).padEnd(28)} ${shown(contrast(s.lch, [1, 0, 0])).padStart(6)}    ${shown(contrast(s.lch, [0, 0, 0])).padStart(6)}${s.source ? "   <- the colour you gave" : ""}`);
  const text = scale.find((s) => contrast(s.lch, [1, 0, 0]) >= 4.5);
  const edge = scale.find((s) => contrast(s.lch, [1, 0, 0]) >= 3);
  console.log(`\nOn white: ${edge ? edge.step : "none"} and darker reach 3 to 1 (borders, icons, large text); ${text ? text.step : "none"} and darker reach 4.5 to 1 (text).`);
}

function main(argv) {
  const [cmd, ...args] = argv;
  const pos = positional(args);
  if (cmd === "show" && pos[0]) {
    const lch = need(pos[0]);
    const shownOnSrgb = inSrgb(lch);
    const rgb = toRgb(lch).map((v) => Math.round(v * 255));
    console.log(`oklch   ${cssOklch(lch)}`);
    console.log(`hex     ${toHex(lch)}${shownOnSrgb ? "" : "   (nearest colour an ordinary screen can show: same lightness and hue, less chroma)"}`);
    console.log(`rgb     rgb(${rgb.join(" ")})`);
    console.log(`screens ${shownOnSrgb ? "every screen can show it" : inP3(lch) ? "wide-colour screens only (Display P3: recent phones and laptops). Give the hex above as the fallback" : "no common screen can show it; it will be shown as a less vivid colour"}`);
    console.log(`on white ${shown(contrast(lch, [1, 0, 0]))} to 1, on black ${shown(contrast(lch, [0, 0, 0]))} to 1`);
    return 0;
  }
  if (cmd === "contrast" && pos.length >= 2) {
    const { text, behind, mixed } = pair(pos[0], pos[1]);
    const ratio = contrast(text, behind);
    console.log(`${shown(ratio)} to 1${mixed ? `   (see-through text, drawn as ${toHex(text)} on this background)` : ""}`);
    console.log(ratio >= 4.5 ? "Enough for any text (WCAG 2.2, 1.4.3)." : ratio >= 3 ? "Enough for large text (24px, or 18.66px bold), borders of controls, icons and focus outlines (1.4.3, 1.4.11). Not enough for ordinary text, which needs 4.5." : "Not enough for text or for the edge of a control. Ordinary text needs 4.5, large text and control edges need 3.");
    return ratio >= 3 ? 0 : 1;
  }
  if (cmd === "fix" && pos.length >= 2) {
    const { text, behind, mixed } = pair(pos[0], pos[1]);
    if (mixed) console.log(`See-through text, drawn as ${toHex(text)} on this background. The answer below is a solid colour to use instead.`);
    const min = Number(flag(args, "--min", "4.5"));
    const before = contrast(text, behind);
    if (before >= min) { console.log(`Already ${shown(before)} to 1. Nothing to change.`); return 0; }
    const got = fix(text, behind, min);
    if (!got) { console.log(`No lightness of ${toHex(text)} reaches ${min} to 1 on ${toHex(behind)}. Change the background.`); return 1; }
    console.log(`was     ${describe(text)}   ${shown(before)} to 1`);
    console.log(`use     ${describe(got.lch)}   ${shown(contrast(got.lch, behind))} to 1`);
    console.log(`Same hue${Math.abs(got.lch[1] - text[1]) > 0.005 ? ", a little less vivid because the screen cannot show more at that lightness" : " and chroma"}; lightness moved ${round(got.moved * 100, 1)} points.`);
    return 0;
  }
  if (cmd === "ramp" && pos[0]) { printScale(ramp(need(pos[0]), Number(flag(args, "--steps", "11"))), flag(args, "--name", "brand"), args); return 0; }
  if (cmd === "neutrals" && pos[0]) { printScale(neutrals(need(pos[0]), Number(flag(args, "--steps", "11")), Number(flag(args, "--tint", "0.012"))), flag(args, "--name", "neutral"), args); return 0; }
  if (cmd === "matrix" && pos.length >= 2) {
    const see = pos.find((p) => (parse(p) || { alpha: 1 }).alpha < 1);
    if (see) { console.error(`${see} is see-through. The table compares solid colours; give each as the eye ends up seeing it.`); return 2; }
    const cols = pos.map(need);
    console.log("text \\ behind".padEnd(16) + pos.map((p) => p.slice(0, 9).padStart(10)).join(""));
    cols.forEach((c, i) => console.log(pos[i].slice(0, 15).padEnd(16) + cols.map((d, j) => (i === j ? "-" : shown(contrast(c, d)) + (contrast(c, d) >= 4.5 ? " " : contrast(c, d) >= 3 ? "~" : "x")).padStart(10)).join("")));
    console.log("\nNo mark: enough for any text (4.5). ~ large text and control edges only (3). x not enough for either.");
    return 0;
  }
  if (cmd === "blind" && pos.length >= 2) {
    const cols = pos.map(need);
    const found = merged(cols);
    for (const kind of KINDS) console.log(`${kind.split(" (")[0].padEnd(11)} ${cols.map((c) => toHex(simulate(c, kind))).join("  ")}`);
    if (!found.length) { console.log("\nEvery pair stays clearly different for all three kinds of colour-blindness."); return 0; }
    console.log("");
    for (const f of found) console.log(f.kind === "everyone" ? `${pos[f.a]} and ${pos[f.b]} are close for everyone (difference ${round(f.normal, 3)}).` : `${pos[f.a]} and ${pos[f.b]} merge for people who are ${f.kind}: difference ${round(f.normal, 3)} falls to ${round(f.seen, 3)}.`);
    console.log("\nWhere two of these carry different meanings, add a second cue people can see. A word beside the colour is best; a familiar icon next; shapes and patterns only where words will not fit, with a key.");
    return 1;
  }
  if (cmd === "scan" && pos[0]) {
    if (!fs.existsSync(pos[0])) { console.error(`Not found: ${pos[0]}`); return 2; }
    const got = scan(pos[0]);
    if (args.includes("--json")) { console.log(JSON.stringify(got, null, 2)); return 0; }
    console.log(`${got.files} files read. ${got.uses} colour values written: ${got.written} different spellings, ${got.looks} colours that look different.`);
    console.log(`${got.named} sit in a named variable; ${got.raw} are written straight into a rule or component.\n`);
    for (const g of got.groups.slice(0, 40)) {
      const spellings = Object.keys(g.values);
      console.log(`${g.hex}${g.alpha < 1 ? ` at ${Math.round(g.alpha * 100)}%` : ""}  used ${g.uses}x${g.tokens.length ? `  named ${g.tokens.slice(0, 3).join(", ")}` : ""}${spellings.length > 1 ? `  written ${spellings.length} ways: ${spellings.slice(0, 4).join(", ")}` : ""}`);
      console.log(`    ${g.places.slice(0, 3).join("  ")}`);
    }
    if (got.groups.length > 40) console.log(`... and ${got.groups.length - 40} more (use --json for all).`);
    return 0;
  }
  console.error("Usage: colour.mjs show|contrast|fix|ramp|neutrals|matrix|blind|scan ...  (see the top of this file)");
  return 2;
}

const invoked = process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));
if (invoked) process.exit(main(process.argv.slice(2)));
