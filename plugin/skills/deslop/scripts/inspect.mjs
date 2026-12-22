#!/usr/bin/env node
// Read a rendered region in its actual state. Return locations instead of page text.
// No scores or proposed removals. Run again after real pointer or keyboard input.
import { realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";

function inspect(selector) {
  const regions = document.querySelectorAll(selector);
  if (regions.length !== 1) throw new Error(`Expected one region for ${selector}, found ${regions.length}`);
  const root = regions[0];
  const rect = root.getBoundingClientRect();
  const lines = [], controls = [], copy = new Map();
  const limit = 24;
  const location = el => {
    const r = el.getBoundingClientRect();
    return { tag: el.localName, x: Math.round(r.left), y: Math.round(r.top) };
  };
  const clear = color => color === "transparent" || /^rgba\(.+, 0\)$/.test(color);
  const edges = style => ["Top", "Right", "Bottom", "Left"].filter(side => {
    const width = parseFloat(style["border" + side + "Width"]);
    return width > 0 && width <= 1 && !clear(style["border" + side + "Color"]);
  });

  for (const el of [root, ...root.querySelectorAll("*")]) {
    const box = el.getBoundingClientRect();
    if (!box.width || !box.height || box.right <= 0 || box.bottom <= 0 ||
        box.left >= innerWidth || box.top >= innerHeight) continue;
    const style = getComputedStyle(el);
    if (style.visibility !== "visible" || style.opacity === "0" ||
        el.checkVisibility?.({ opacityProperty: true }) === false) continue;

    const sides = edges(style);
    const rule = el.matches('hr,[role="separator"]') ||
      (Math.min(box.height, box.width) <= 1 && !clear(style.backgroundColor));
    if (sides.length || rule) lines.push({ ...location(el), sides, rule });

    if (el.matches('h1,h2,h3,h4,h5,h6,p,label,legend,figcaption,[role="heading"]')) {
      const words = el.innerText?.trim().replace(/\s+/g, " ");
      if (words) {
        if (!copy.has(words)) copy.set(words, []);
        copy.get(words).push(location(el));
      }
    }
    if (el.matches('a[href],button,summary,[role="button"],[role="link"],[role="tab"]')) {
      controls.push({
        ...location(el), hover: el.matches(":hover"), focus: el.matches(":focus-visible"),
        decoration: style.textDecorationLine, thinBorders: sides,
        outline: style.outlineStyle, shadow: style.boxShadow !== "none",
        generated: ["::before", "::after"].filter(part =>
          !["none", "normal"].includes(getComputedStyle(el, part).content)),
        active: el.matches(":active"),
      });
    }
  }

  // Keep a focused control in the sample even at the end of a long list.
  const interacting = c => Number(c.active || c.hover || c.focus);
  controls.sort((a, b) => interacting(b) - interacting(a));
  const repeated = [...copy.values()].filter(group => group.length > 1);
  return {
    viewport: [innerWidth, innerHeight], region: [Math.round(rect.width), Math.round(rect.height)],
    repeated: repeated.slice(0, limit).map(group => ({ count: group.length, places: group.slice(0, limit) })),
    lineElements: lines.length, lines: lines.slice(0, limit),
    controlCount: controls.length, controls: controls.slice(0, limit),
    truncated: [lines, controls, repeated, ...repeated].some(group => group.length > limit),
  };
}

export function pageScript(selector = "body") {
  return `(${inspect})(${JSON.stringify(selector)})`;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === realpathSync(process.argv[1])) {
  console.log(pageScript(process.argv[2]));
}
