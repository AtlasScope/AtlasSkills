#!/usr/bin/env node
// Stress: puts worst-case words into a running page and measures what gives way. Demo text is short and
// tidy. Real names, titles, amounts and translations are not. This swaps the short pieces of text on a
// screen (labels, names, headings, numbers) for hard ones, then reports what was cut off, what spilled out
// of its box, what now overlaps a neighbour and whether the page scrolls sideways. It changes only the
// page in the browser, never a file, and puts everything back when asked.
//
//   node stress.mjs <case> [selector]     prints a script to run inside the page; it returns the result
//   node stress.mjs restore               prints the script that puts the original words back
//
// Cases:
//   long      every piece of text three times its length
//   unbroken  one long word with nowhere to break (an email address, a surname, a file name). It goes into
//             data only: headings, labels, column titles, buttons and menus are the product's own words,
//             which get longer in translation (the long and scripts cases) but never become an address
//   short     a single character where a word was expected
//   scripts   a long German compound, Arabic (right to left), Japanese, Vietnamese accents, emoji families
//   numbers   every number replaced by one in the billions with decimals
//
// Run the printed script the same way as measure.mjs (a browser tool's "run JavaScript", Playwright's
// page.evaluate, the console). The page stays stressed after the script returns, so take the picture
// then. Run `restore`, or reload, before the next case. A selector limits the swap to one part of the page.
//
// What it cannot see: text drawn inside a canvas or an image, values typed into fields, and anything the
// page renders again from its own data (a framework may put the original words back on its next update;
// `swapped` then comes back larger than what the picture shows, so trust the picture). It is a fast first
// pass. Real long data, fed through the product's own seed or mock, is still the proof.

import { realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";

export const CASES = ["long", "unbroken", "short", "scripts", "numbers"];

/** Runs inside the page. Defines window.__keenStress once; everything it needs is inside. */
export function install() {
  if (window.__keenStress) return;
  const original = new Map();
  const FILL = " and a considerably longer piece of text than anybody planned for when this was designed";
  const UNBROKEN = "Wolfeschlegelsteinhausenbergerdorff-Featherstonehaugh@subsidiary.international-holdings.example";
  const SCRIPTS = ["Rindfleischetikettierungsüberwachungsaufgabenübertragungsgesetz", "مرحبا بكم في لوحة التحكم الخاصة بحسابكم الجديد", "これは折り返しを確認するための非常に長い日本語のテキストです", "Nguyễn Thị Minh Khai ở Thành phố Hồ Chí Minh", "👩‍👩‍👧‍👦 Ünïcødé ẞtraße 🏳️‍🌈 🎉"];
  // Words the product wrote, as opposed to data it shows.
  const OWN_WORDS = "label, legend, th, button, summary, h1, h2, h3, h4, h5, h6, nav, header, footer, [role='button'], [role='tab'], [role='menuitem'], [role='columnheader'], [role='navigation']";
  const make = {
    long: (t) => (t + FILL).slice(0, Math.max(40, t.length * 3)),
    unbroken: (t, i, el) => (el.closest(OWN_WORDS) ? null : UNBROKEN),
    short: () => "X",
    scripts: (t, i) => SCRIPTS[i % SCRIPTS.length],
    numbers: (t) => (/\d/.test(t) ? t.replace(/\d[\d.,]*/g, "9,876,543,210.99") : null),
  };
  const shown = (el) => {
    const s = getComputedStyle(el);
    if (s.display === "none" || s.visibility !== "visible" || Number(s.opacity) === 0) return false;
    const r = el.getBoundingClientRect();
    return r.width > 1 && r.height > 1;
  };
  const where = (el) => {
    const r = el.getBoundingClientRect();
    return { x: Math.round(r.left + scrollX), y: Math.round(r.top + scrollY), w: Math.round(r.width), h: Math.round(r.height) };
  };
  const name = (el) => {
    const id = el.id ? `#${el.id}` : "";
    const cls = typeof el.className === "string" && el.className.trim() ? "." + el.className.trim().split(/\s+/).slice(0, 2).join(".") : "";
    return `${el.tagName.toLowerCase()}${id}${cls}`.slice(0, 80);
  };
  const leaves = (root) => {
    const out = [];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const el = n.parentElement;
      const text = n.nodeValue.trim();
      if (!el || !text || text.length > 80) continue;
      if (/^(SCRIPT|STYLE|NOSCRIPT|TEXTAREA|OPTION|TITLE|TEMPLATE)$/.test(el.tagName) || el.closest("[contenteditable], svg, [aria-hidden='true']")) continue;
      if (!shown(el)) continue;
      out.push(n);
      if (out.length >= 600) break;
    }
    return out;
  };
  // Boxes that already hide or spill content before any swap are not this test's finding.
  const overflowing = (el) => ({ x: el.scrollWidth > el.clientWidth + 1, y: el.scrollHeight > el.clientHeight + 1 });
  const hides = (v) => v === "hidden" || v === "clip";
  const textBox = (node) => {
    const range = document.createRange();
    range.selectNodeContents(node);
    let box = null;
    for (const r of range.getClientRects()) {
      if (!r.width && !r.height) continue;
      box = box ? { left: Math.min(box.left, r.left), right: Math.max(box.right, r.right), top: Math.min(box.top, r.top), bottom: Math.max(box.bottom, r.bottom) } : { left: r.left, right: r.right, top: r.top, bottom: r.bottom };
    }
    return box;
  };
  const touching = (a, b) => {
    const x = Math.min(a.right, b.right) - Math.max(a.left, b.left);
    const y = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
    return x > 2 && y > 2;
  };
  const neighbourOverlaps = (els) => {
    const pairs = new Set();
    for (const el of els) {
      const parent = el.parentElement;
      if (!parent) continue;
      const kids = [...parent.children].filter((k) => shown(k) && getComputedStyle(k).position !== "absolute" && getComputedStyle(k).position !== "fixed").slice(0, 40);
      const rects = kids.map((k) => k.getBoundingClientRect());
      for (let i = 0; i < kids.length; i += 1) for (let j = i + 1; j < kids.length; j += 1) if (touching(rects[i], rects[j])) pairs.add(kids[i].__keenId + "|" + kids[j].__keenId);
    }
    return pairs;
  };
  // A phone browser widens its window to fit a page that is too wide, so innerWidth grows with the overflow
  // and cannot be the yardstick. The layout width does not grow. (On a desktop it is the window less a scrollbar.)
  const screenWidth = () => { const w = document.documentElement.clientWidth; return w && innerWidth - w > 20 ? w : innerWidth; };
  // How far a piece of text reaches past the box that holds it.
  const reach = (node) => {
    const box = textBox(node), el = node.parentElement;
    if (!box || !el) return 0;
    const holder = el.getBoundingClientRect();
    return Math.max(box.right - holder.right, holder.left - box.left, box.bottom - holder.bottom);
  };
  let counter = 0;
  const tag = (el) => { if (!el.__keenId) { counter += 1; el.__keenId = counter; } return el; };

  function restore() {
    let put = 0;
    for (const [node, text] of original) { if (node.isConnected) { node.nodeValue = text; put += 1; } }
    original.clear();
    return { restored: put };
  }

  function run(kind, selector) {
    if (!make[kind]) return { error: `Unknown case "${kind}". Use one of: ${Object.keys(make).join(", ")}.` };
    restore();
    const root = selector ? document.querySelector(selector) : document.body;
    if (!root) return { error: `Nothing on the page matches ${selector}.` };
    const nodes = leaves(root);
    const holders = [...new Set(nodes.map((n) => n.parentElement))];
    for (const el of holders) { tag(el); if (el.parentElement) [...el.parentElement.children].forEach(tag); }
    const before = new Map();
    for (const el of holders) for (let a = el; a && a !== document.documentElement; a = a.parentElement) if (!before.has(a)) before.set(a, overflowing(a));
    const overlapsBefore = neighbourOverlaps(holders);
    const page = document.scrollingElement || document.documentElement;
    const screen = screenWidth();
    const sidewaysBefore = page.scrollWidth > screen + 1;
    // Tight headings (line-height 1) already have letters past their line box. That is not this test's finding.
    const reachBefore = new Map(nodes.map((n) => [n, reach(n)]));
    const heightBefore = page.scrollHeight;

    let swapped = 0;
    nodes.forEach((node, i) => {
      const raw = node.nodeValue;
      const next = make[kind](raw.trim(), i, node.parentElement);
      if (next === null || next === raw.trim()) return;
      original.set(node, raw);
      node.nodeValue = raw.replace(raw.trim(), () => next);
      swapped += 1;
    });
    void document.body.offsetHeight;

    const cutOff = [], shortened = [], spills = [];
    const reported = new Set();
    // A box that cuts content holds many pieces of text. The one to name is the one that pokes out furthest.
    const pokes = (node, box) => { const b = textBox(node); if (!b) return 0; const r = box.getBoundingClientRect(); return Math.max(b.right - r.right, b.bottom - r.bottom, 0); }; // right and down: where a box's hidden overflow is counted
    const worst = new Map();
    for (const node of original.keys()) {
      const el = node.parentElement;
      if (!el || !node.isConnected) continue;
      let hidden = null, scrolls = false;
      for (let a = el; a && a !== document.documentElement; a = a.parentElement) {
        const s = getComputedStyle(a);
        const now = overflowing(a), was = before.get(a) || { x: false, y: false };
        const cutX = hides(s.overflowX) && now.x && !was.x;
        const cutY = hides(s.overflowY) && now.y && !was.y;
        if (cutX || cutY) {
          const meant = (cutX && s.textOverflow === "ellipsis") || (cutY && s.webkitLineClamp && s.webkitLineClamp !== "none");
          hidden = { box: a, meant };
          break;
        }
        // A box that scrolls on purpose keeps its content reachable.
        if (s.overflowX === "auto" || s.overflowX === "scroll" || s.overflowY === "auto" || s.overflowY === "scroll") { scrolls = true; break; }
      }
      if (hidden) {
        const by = pokes(node, hidden.box), seen = worst.get(hidden.box);
        if (seen) { if (by > seen.by) { seen.by = by; seen.entry.was = original.get(node).trim().slice(0, 40); } continue; }
        const entry = { box: name(hidden.box), where: where(hidden.box), was: original.get(node).trim().slice(0, 40) };
        worst.set(hidden.box, { by, entry });
        if (hidden.meant) {
          // A way in to the full value counts. A title tooltip alone does not: it needs a mouse held still.
          const reachable = !!el.closest("a[href], button, summary, [role='button'], [role='link']");
          const hoverOnly = !reachable && !!(hidden.box.closest("[title]") || el.closest("[title]"));
          shortened.push({ ...entry, fullValueReachable: reachable, ...(hoverOnly ? { onlyOnHover: true } : {}) });
        } else cutOff.push(entry);
        continue;
      }
      if (scrolls || !textBox(node)) continue;
      const out = reach(node);
      if (out > 1.5 && out > (reachBefore.get(node) || 0) + 1.5 && !reported.has(el)) { reported.add(el); spills.push({ box: name(el), where: where(el), by: Math.round(out), was: original.get(node).trim().slice(0, 40) }); }
    }
    const overlapsAfter = neighbourOverlaps(holders);
    const overlaps = [];
    const byId = new Map();
    for (const el of holders) { byId.set(el.__keenId, el); if (el.parentElement) for (const k of el.parentElement.children) byId.set(k.__keenId, k); }
    for (const pair of overlapsAfter) {
      if (overlapsBefore.has(pair)) continue;
      const [a, b] = pair.split("|").map((id) => byId.get(Number(id)));
      if (a && b) overlaps.push({ a: name(a), b: name(b), where: where(a) });
    }
    const LIMIT = 25;
    const cap = (list) => ({ count: list.length, items: list.slice(0, LIMIT) });
    return {
      case: kind,
      width: screen,
      swapped,
      sidewaysScroll: !sidewaysBefore && page.scrollWidth > screen + 1 ? { pageWidth: page.scrollWidth, screenWidth: screen } : false,
      cutOff: cap(cutOff),
      spills: cap(spills),
      overlaps: cap(overlaps),
      shortened: { count: shortened.length, withoutAWayToReadTheRest: shortened.filter((s) => !s.fullValueReachable).length, items: shortened.slice(0, LIMIT) },
      pageGrew: heightBefore ? Number((page.scrollHeight / heightBefore).toFixed(2)) : 1,
      holds: !cutOff.length && !spills.length && !overlaps.length && !(!sidewaysBefore && page.scrollWidth > screen + 1),
      note: "The page is still showing the swapped words. Take the picture now, then run the restore script or reload.",
    };
  }
  window.__keenStress = { run, restore };
}

/** The script to run in the page for one case, or for `restore`. */
export function pageScript(kind, selector) {
  if (kind !== "restore" && !CASES.includes(kind)) throw new Error(`Unknown case "${kind}". Use one of: ${CASES.join(", ")}.`);
  // The selector is the only free text that goes into the script. Written as a string that cannot end the
  // script or a surrounding <script> tag early.
  const quoted = (text) => JSON.stringify(text).replace(/[<>/\u2028\u2029]/g, (c) => "\\u" + c.charCodeAt(0).toString(16).padStart(4, "0"));
  const call = kind === "restore" ? "window.__keenStress.restore()" : `window.__keenStress.run(${quoted(kind)}, ${selector ? quoted(String(selector)) : "null"})`;
  return `(() => { (${install.toString()})(); return ${call}; })()`;
}

const invoked = process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));
if (invoked) {
  const [kind, selector] = process.argv.slice(2);
  if (kind !== "restore" && !CASES.includes(kind)) {
    console.error(`Usage: stress.mjs <${CASES.join("|")}|restore> [selector]`);
    process.exit(2);
  }
  console.log(pageScript(kind, selector));
}
