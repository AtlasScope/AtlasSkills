#!/usr/bin/env node
// Phone: finds the things that make a website feel like a website on a phone, the ones a desktop browser
// never shows. It reads the running page and its style rules and changes nothing.
//
//   node phone.mjs            prints a script to run inside the page (same way as measure.mjs)
//
// Run it at a phone width with the browser acting as a touch device. measure.mjs already reports small tap
// targets and sideways scrolling; this covers the rest:
//
//   zoom          the page blocks pinch-zoom (WCAG 2.2, 1.4.4 Resize Text)
//   tallScreens   full-height sections sized in vh, which is taller than what is visible while the browser's
//                 bars show; dvh and svh exist for this (CSS Values and Units Level 4, viewport units)
//   stickyHover   hover styles outside a (hover: hover) query; on touch they stay on after a tap
//                 (Media Queries Level 4, the hover feature)
//   fieldZoom     fields whose text is under 16px; Safari on iPhone zooms the page when one is focused
//   keyboards     fields that will raise the wrong keyboard or cannot be filled automatically
//                 (HTML: the inputmode and autocomplete attributes; WCAG 2.2, 1.3.5 Identify Input Purpose)
//   edges         bars fixed to the top or bottom of a page that draws under the notch and home indicator
//                 without leaving room for them (CSS Environment Variables: safe-area-inset-*)
//   scrollLeak    a scrolling sheet, drawer or dialog that hands its scroll to the page behind it
//                 (CSS Overscroll Behavior Level 1)
//   bars          fixed bars that together take more than a quarter of the screen
//   textInflation the root does not pin text-size-adjust, so an iPhone on its side may enlarge some text
//
// `problems` are things a person will run into. `notes` are worth a look and may be on purpose. A style
// sheet from another site cannot be read from inside the page; `unreadableSheets` counts them, and the
// style-rule checks then cover less than the whole page. Nothing here replaces holding a real phone.

import { realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";

/** True when a CSS length value sizes something to most of the screen in plain vh. */
export function usesPlainVh(value) {
  const hits = String(value).match(/(?<![\w.])(\d+(?:\.\d+)?)vh\b/g) || [];
  return hits.some((h) => parseFloat(h) >= 90);
}

/** What keyboard and autofill hint a field should have, from the words around it. Null when nothing is implied. */
export function fieldPurpose(words) {
  const t = String(words).toLowerCase();
  if (/e-?mail/.test(t)) return { type: "email", autocomplete: "email" };
  if (/\b(phone|mobile|tel|telephone)\b|phone/.test(t)) return { type: "tel", autocomplete: "tel" };
  if (/one[- ]?time|\botp\b|verification code|security code|\bpin\b|2fa/.test(t)) return { inputmode: "numeric", autocomplete: "one-time-code" };
  if (/\b(zip|postal|postcode)\b/.test(t)) return { autocomplete: "postal-code" };
  if (/card ?number|cc-?number/.test(t)) return { inputmode: "numeric", autocomplete: "cc-number" };
  if (/\b(amount|quantity|qty|price)\b/.test(t)) return { inputmode: "decimal" };
  if (/\b(url|website)\b/.test(t)) return { type: "url", autocomplete: "url" };
  if (/search/.test(t)) return { type: "search" };
  return null;
}

/** Runs inside the page. Everything it needs is passed in or defined within. */
export function phonePage(helpers) {
  const { usesPlainVh, fieldPurpose } = helpers;
  const LIMIT = 15;
  const shown = (el) => {
    const s = getComputedStyle(el);
    if (s.display === "none" || s.visibility !== "visible" || Number(s.opacity) === 0) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  };
  const name = (el) => {
    const id = el.id ? `#${el.id}` : "";
    const cls = typeof el.className === "string" && el.className.trim() ? "." + el.className.trim().split(/\s+/).slice(0, 2).join(".") : "";
    return `${el.tagName.toLowerCase()}${id}${cls}`.slice(0, 80);
  };
  const problems = [], notes = [];
  const add = (list, id, what, items, extra = {}) => { if (items.length) list.push({ id, what, count: items.length, items: items.slice(0, LIMIT), ...extra }); };

  // The viewport line.
  const meta = document.querySelector('meta[name="viewport"]');
  const content = meta ? meta.getAttribute("content") || "" : "";
  const setting = {};
  for (const part of content.split(/[,;]/)) { const [k, v] = part.split("=").map((x) => (x || "").trim().toLowerCase()); if (k) setting[k] = v; }
  const viewport = { present: !!meta, content, coversNotch: setting["viewport-fit"] === "cover" };
  if (!meta) problems.push({ id: "viewport", what: "No viewport line in the page head, so a phone lays the page out as a wide desktop page and shrinks it.", count: 1, items: [] });
  else if (!/width\s*=\s*device-width/.test(content)) problems.push({ id: "viewport", what: "The viewport line does not set width=device-width, so a phone will not lay the page out at its own width.", count: 1, items: [content] });
  const maxScale = parseFloat(setting["maximum-scale"]);
  if (setting["user-scalable"] === "no" || setting["user-scalable"] === "0" || (maxScale && maxScale < 2)) problems.push({ id: "zoom", what: "The page blocks or limits pinch-zoom. People who need larger text cannot enlarge it.", count: 1, items: [content] });

  // Style rules.
  let unreadableSheets = 0, usesSafeArea = false;
  const tall = [], hover = [];
  const visit = (rules, media) => {
    for (const rule of rules) {
      const condition = rule.media ? rule.media.mediaText : rule.conditionText || "";
      // Rules inside a media query that does not apply at this width, or a feature test that fails, are not in force.
      if (rule.media && rule.media.mediaText && !matchMedia(rule.media.mediaText).matches) continue;
      if (!rule.media && rule.conditionText && typeof CSSSupportsRule !== "undefined" && rule instanceof CSSSupportsRule && !CSS.supports(rule.conditionText)) continue;
      const inside = condition ? media.concat(condition) : media;
      if (rule.selectorText && rule.style) {
        const text = rule.style.cssText;
        if (text.includes("safe-area-inset")) usesSafeArea = true;
        for (const prop of ["height", "min-height", "max-height", "block-size", "min-block-size"]) {
          const value = rule.style.getPropertyValue(prop);
          if (value && usesPlainVh(value)) tall.push({ selector: rule.selectorText.slice(0, 100), declares: `${prop}: ${value}` });
        }
        if (/:hover/.test(rule.selectorText) && !inside.some((m) => /hover\s*:\s*hover/.test(m))) hover.push(rule.selectorText);
      }
      if (rule.cssRules && rule.cssRules.length) visit(rule.cssRules, inside);
    }
  };
  for (const sheet of document.styleSheets) {
    let rules = null;
    try { rules = sheet.cssRules; } catch { unreadableSheets += 1; }
    if (rules && sheet.media && sheet.media.mediaText && !matchMedia(sheet.media.mediaText).matches) rules = null;
    if (rules) visit(rules, sheet.media && sheet.media.mediaText ? [sheet.media.mediaText] : []);
  }
  for (const el of document.querySelectorAll("[style*='safe-area-inset']")) if (el) usesSafeArea = true;
  const matches = (selector) => { try { return [...document.querySelectorAll(selector)].some(shown); } catch { return false; } };
  add(problems, "tallScreens", "Sized to the full screen in vh. On a phone that is taller than what is visible while the browser's bars show, so the bottom is cut off or the page jumps. Use dvh (or svh) with vh as the fallback line before it.", tall.filter((t) => matches(t.selector)));
  const hoverLive = [...new Set(hover)].filter((selector) => matches(selector.split(",").filter((s) => s.includes(":hover")).map((s) => s.replace(/:hover/g, "")).join(",") || "*"));
  add(notes, "stickyHover", "Hover styles that also apply on touch, where they stay on after a tap until the person taps elsewhere. Put them inside @media (hover: hover), and give touch its own pressed style with :active.", hoverLive.map((s) => s.slice(0, 100)));

  // Fields.
  const fields = [...document.querySelectorAll("input, select, textarea")].filter((el) => shown(el) && !/^(hidden|checkbox|radio|range|color|file|submit|button|reset|image)$/.test(el.type));
  add(problems, "fieldZoom", "Fields with text under 16px. Safari on iPhone zooms the whole page in when one is focused and does not zoom back out.", fields.filter((el) => parseFloat(getComputedStyle(el).fontSize) < 16).map((el) => ({ field: name(el), size: getComputedStyle(el).fontSize })));
  const wrongKeyboard = [], noAutofill = [];
  for (const el of fields) {
    if (el.tagName !== "INPUT") continue;
    const label = el.labels && el.labels[0] ? el.labels[0].innerText : "";
    const purpose = fieldPurpose([el.name, el.id, el.getAttribute("autocomplete"), el.placeholder, el.getAttribute("aria-label"), label].filter(Boolean).join(" "));
    if (el.type === "password" && !/current-password|new-password/.test(el.getAttribute("autocomplete") || "")) noAutofill.push({ field: name(el), add: 'autocomplete="current-password" or "new-password"' });
    if (!purpose) continue;
    const typeOk = !purpose.type || el.type === purpose.type || (purpose.type !== "search" && el.inputMode === purpose.type);
    const modeOk = !purpose.inputmode || el.inputMode === purpose.inputmode || el.type === "number" || el.type === "tel";
    if (!typeOk) wrongKeyboard.push({ field: name(el), has: `type="${el.type}"`, use: `type="${purpose.type}"` });
    else if (!modeOk) wrongKeyboard.push({ field: name(el), has: `type="${el.type}"`, use: `inputmode="${purpose.inputmode}"` });
    if (purpose.autocomplete && !(el.getAttribute("autocomplete") || "").includes(purpose.autocomplete)) noAutofill.push({ field: name(el), add: `autocomplete="${purpose.autocomplete}"` });
  }
  add(problems, "keyboards", "Fields that raise the wrong on-screen keyboard for what they ask for.", wrongKeyboard);
  add(notes, "autofill", "Fields the phone could fill in for the person if they said what they are for.", noAutofill);

  // Things stuck to the screen.
  const stuck = [];
  for (const el of document.querySelectorAll("body *")) {
    const s = getComputedStyle(el);
    if (s.position !== "fixed" && s.position !== "sticky") continue;
    if (!shown(el)) continue;
    const r = el.getBoundingClientRect();
    if (r.width < innerWidth * 0.6) continue;
    const top = r.top <= 1 && r.bottom < innerHeight / 2;
    const bottom = r.bottom >= innerHeight - 1 && r.top > innerHeight / 2;
    if (top || bottom) stuck.push({ el, s, r, edge: top ? "top" : "bottom" });
  }
  const barShare = stuck.reduce((sum, b) => sum + b.r.height, 0) / innerHeight;
  if (barShare > 0.25) problems.push({ id: "bars", what: `Bars fixed to the top and bottom take ${Math.round(barShare * 100)}% of the screen's height, before the keyboard opens.`, count: stuck.length, items: stuck.map((b) => ({ bar: name(b.el), edge: b.edge, height: Math.round(b.r.height) })) });
  if (viewport.coversNotch && stuck.length && !usesSafeArea) problems.push({ id: "edges", what: "The page draws under the notch and home indicator (viewport-fit=cover) and has bars fixed to the screen edge, but nothing leaves room with env(safe-area-inset-*). Their content will sit under the system's own areas.", count: stuck.length, items: stuck.map((b) => ({ bar: name(b.el), edge: b.edge })) });
  if (!viewport.coversNotch && stuck.some((b) => b.edge === "bottom") && !usesSafeArea) notes.push({ id: "edges", what: "A bar is fixed to the bottom. Without viewport-fit=cover the browser keeps the page clear of the home indicator in portrait; if the product is ever added to the home screen or the viewport line changes, the bar needs padding of env(safe-area-inset-bottom).", count: 1, items: stuck.filter((b) => b.edge === "bottom").map((b) => ({ bar: name(b.el) })) });

  // Scrolling areas that sit over the page.
  const leaks = [];
  for (const el of document.querySelectorAll("body *")) {
    const s = getComputedStyle(el);
    if (!/(auto|scroll)/.test(s.overflowY) || el.scrollHeight <= el.clientHeight + 1 || !shown(el)) continue;
    let over = false;
    for (let a = el; a && a !== document.body; a = a.parentElement) if (getComputedStyle(a).position === "fixed") { over = true; break; }
    if (over && s.overscrollBehaviorY === "auto") leaks.push({ area: name(el) });
  }
  add(problems, "scrollLeak", "A scrolling panel that sits over the page passes its scroll to the page behind when it reaches its end. Set overscroll-behavior: contain on it.", leaks);

  const adjust = getComputedStyle(document.documentElement).webkitTextSizeAdjust || getComputedStyle(document.documentElement).textSizeAdjust || "";
  if (adjust && adjust !== "100%") notes.push({ id: "textInflation", what: "The root element does not set text-size-adjust: 100%, so an iPhone turned on its side may enlarge some text and not other text.", count: 1, items: [`text-size-adjust: ${adjust}`] });

  return {
    // A phone browser widens its window to fit a page that is too wide; the layout width is the screen's.
    width: document.documentElement.clientWidth && innerWidth - document.documentElement.clientWidth > 20 ? document.documentElement.clientWidth : innerWidth,
    height: innerHeight,
    touch: matchMedia("(pointer: coarse)").matches,
    viewport,
    problems,
    notes,
    homeScreen: {
      manifest: !!document.querySelector('link[rel="manifest"]'),
      touchIcon: !!document.querySelector('link[rel~="apple-touch-icon"]'),
      themeColour: !!document.querySelector('meta[name="theme-color"]'),
    },
    usesSafeArea,
    unreadableSheets,
    notChecked: ["how it feels in the hand", "the on-screen keyboard covering a field or a fixed bar", "a real notch, home indicator and browser bars", "text sized by the phone's own larger-text setting"],
  };
}

/** The script to run in the page. */
export function pageScript() {
  return `(() => { const usesPlainVh = ${usesPlainVh.toString()}; const fieldPurpose = ${fieldPurpose.toString()}; return (${phonePage.toString()})({ usesPlainVh, fieldPurpose }); })()`;
}

const invoked = process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));
if (invoked) console.log(pageScript());
