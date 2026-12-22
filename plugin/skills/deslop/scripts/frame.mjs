#!/usr/bin/env node
// Print one expression for the open page. Measure chosen units, never guess their importance.
import { realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";

async function frame(selectors) {
  const groups = selectors.map(selector => [...document.querySelectorAll(selector)]);
  const elements = new Set(groups.flat());
  const seen = new Map();
  if (elements.size) await new Promise((resolve, reject) => {
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) seen.set(entry.target, entry);
      if (seen.size === elements.size) {
        clearTimeout(timer);
        observer.disconnect();
        resolve();
      }
    }, { threshold: [0, 1] });
    const timer = setTimeout(() => {
      observer.disconnect();
      reject(new Error("No complete frame. Bring the page to the foreground and retry."));
    }, 5000);
    elements.forEach(el => observer.observe(el));
  });

  const { clientWidth: width, clientHeight: height } = document.documentElement;
  return {
    width, height, innerWidth, innerHeight,
    scrollX, scrollY, coarse: matchMedia("(pointer: coarse)").matches,
    groups: groups.map((items, i) => {
      const result = { selector: selectors[i], matched: items.length, noBox: 0, outside: 0,
        partial: 0, full: 0, hitMisses: [], medianHeight: null, first: null };
      const heights = [];
      items.forEach((el, index) => {
        const { boundingClientRect: box, intersectionRatio, intersectionRect: visible } = seen.get(el);
        if (!box.width || !box.height) { result.noBox++; return; }
        // Mobile overflow can expand the observer root far beyond the captured viewport.
        // Keep ancestor clipping, then intersect that result with the layout viewport.
        let fraction = intersectionRatio;
        if (visible.left < 0 || visible.top < 0 || visible.right > width || visible.bottom > height) {
          const w = Math.max(0, Math.min(width, visible.right) - Math.max(0, visible.left));
          const h = Math.max(0, Math.min(height, visible.bottom) - Math.max(0, visible.top));
          fraction = Math.min(fraction, w * h / (box.width * box.height));
        }
        // Intersection measures the element, not how much of its chosen image fits inside.
        if (el instanceof HTMLImageElement) {
          const style = getComputedStyle(el);
          if (style.objectFit === "cover") {
            const size = axis => {
              const inset = axis === "width" ? ["Left", "Right"] : ["Top", "Bottom"];
              const outer = parseFloat(style[axis]);
              if (style.boxSizing !== "border-box") return outer;
              return outer - inset.reduce((sum, side) => sum + parseFloat(style["padding" + side])
                + parseFloat(style["border" + side + "Width"]), 0);
            };
            const w = size("width"), h = size("height");
            const ratio = el.complete && el.naturalWidth && el.naturalHeight && w > 0 && h > 0
              ? (w / h) / (el.naturalWidth / el.naturalHeight) : null;
            (result.coverImages ??= []).push({ index, position: style.objectPosition,
              widthShare: ratio ? Math.min(1, ratio) : null, heightShare: ratio ? Math.min(1, 1 / ratio) : null });
          }
        }
        heights.push(box.height);
        if (!index) result.first = { top: box.top, left: box.left, fraction };
        if (fraction === 0) result.outside++;
        else if (fraction < 1) result.partial++;
        else {
          result.full++;
          // Catch sticky bars that cover only an edge, even when the centre still works.
          const x = box.left + box.width / 2, y = box.top + box.height / 2;
          const dx = Math.min(2, box.width / 2), dy = Math.min(2, box.height / 2);
          const points = { centre: [x, y], top: [x, box.top + dy], bottom: [x, box.bottom - dy],
            left: [box.left + dx, y], right: [box.right - dx, y] };
          const missed = Object.keys(points).filter(key => !el.contains(document.elementFromPoint(...points[key])));
          if (missed.length) result.hitMisses.push({ index, missed });
        }
      });
      heights.sort((a, b) => a - b);
      const n = heights.length;
      if (n) result.medianHeight = (heights[Math.floor((n - 1) / 2)] + heights[Math.floor(n / 2)]) / 2;
      return result;
    }),
  };
}

export function pageScript(selectors) {
  if (!selectors.length) throw new Error("Pass at least one CSS selector, e.g. node frame.mjs 'tbody tr'");
  return `(${frame})(${JSON.stringify(selectors)})`;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === realpathSync(process.argv[1])) {
  console.log(pageScript(process.argv.slice(2)));
}
