#!/usr/bin/env node
// Decision page check: does a decision page meet references/decision-page.md? It reads the open page, flips
// through every option at both sizes, puts the switches back, and changes nothing else.
//
//   node decision-page.mjs     prints a script to run inside the page (the same way as measure.mjs)
//
// Run it with the page at 390 wide (a phone) and again at 1280 wide (a laptop). It returns
// { width, options, problems, notes }. A problem breaks a rule in the reference; a note is worth a look.
// It cannot tell whether the drawn screens look like the product or whether the facts are true: look.

import { realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";

/** The parts of the page, in the order they must appear. */
export const ORDER = ["answer", "why", "decision", "picture", "size", "detail"];

const NUMBER_WORDS = /\b(none|no|zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|half|every|all|twice|double)\b/i;
/** True when a fact is led by a number: a figure, or a number said in words ("None", "Half"). */
export function hasNumber(text) {
  const t = String(text || "");
  return /\d/.test(t) || NUMBER_WORDS.test(t);
}

/** Text that tells the person how to answer. */
export function saysHowToReply(text) {
  return /\b(reply|answer|say|tell me|type)\b/i.test(String(text || ""));
}

function check({ ORDER, hasNumber, saysHowToReply }) {
  return (async () => {
    const problems = [], notes = [];
    const W = innerWidth, phoneWidth = W <= 600, laptop = W >= 1000;
    const part = (p) => document.querySelector(`[data-part="${p}"]`);
    const tick = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const visible = (el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== "hidden"; };
    const inScreen = (el) => !!el.closest("[data-screen]");
    const say = (el) => (el.getAttribute("aria-label") || el.textContent || el.tagName).trim().replace(/\s+/g, " ").slice(0, 40);

    // The AtlasScope header, with the skill's name filled in.
    const brand = document.querySelector("[data-atlasscope]");
    if (!brand) problems.push("No AtlasScope header (assets/atlasscope-header.html, first inside the body).");
    else if (/\{\{TOOL\}\}/.test(brand.outerHTML) || !brand.getAttribute("data-atlasscope").trim()) problems.push("The AtlasScope header still says {{TOOL}}: put the skill names there.");
    else if (!brand.querySelector('svg[aria-label="AtlasScope"], svg title') && !/AtlasScope/.test(brand.textContent)) problems.push("The AtlasScope header has lost its wordmark.");

    // Order and presence.
    const found = ORDER.map((p) => [p, part(p)]);
    for (const [p, el] of found) if (!el) problems.push(`No ${p} part (an element with data-part="${p}").`);
    const present = found.filter(([, el]) => el);
    for (let i = 1; i < present.length; i++) {
      const [a, ea] = present[i - 1], [b, eb] = present[i];
      if (ea.compareDocumentPosition(eb) & Node.DOCUMENT_POSITION_PRECEDING) problems.push(`The ${b} part comes before the ${a} part; the order is ${ORDER.join(", ")}.`);
    }
    const answer = part("answer");
    if (answer && !/^H1$/.test(answer.tagName) && !answer.querySelector("h1")) problems.push("The answer is not the page's title (an h1).");
    if (answer && answer.textContent.trim().split(/\s+/).length < 4) problems.push("The title is not a sentence that gives the answer.");
    const facts = part("why") ? [...part("why").querySelectorAll("li")] : [];
    if (part("why") && (facts.length < 2 || facts.length > 4)) problems.push(`Why has ${facts.length} facts; it needs two to four.`);
    facts.forEach((li, i) => { if (!hasNumber(li.innerText)) problems.push(`Fact ${i + 1} has no number: "${say(li)}".`); });
    const decision = part("decision");
    if (decision && !saysHowToReply(decision.textContent)) problems.push("The decision does not say how to reply.");
    if (decision && (decision.textContent.match(/\?/g) || []).length > 1) notes.push("The decision asks more than one question.");
    const detail = part("detail");
    if (detail) {
      const ds = detail.matches("details") ? [detail] : [...detail.querySelectorAll("details")];
      if (!ds.length) problems.push("The detail is not collapsed (no details element).");
      if (ds.some((d) => d.open)) problems.push("A detail section is open when the page loads.");
    }

    // The frame stays plain: no textures, gradients or pictures behind the report.
    const textured = [];
    for (const el of [document.documentElement, document.body, ...document.body.querySelectorAll("*")]) {
      if (inScreen(el)) continue;
      for (const pseudo of [null, "::before", "::after"]) {
        const bg = getComputedStyle(el, pseudo).backgroundImage;
        if (bg && bg !== "none") { textured.push(el); break; }
      }
    }
    if (textured.length) problems.push(`${textured.length} parts of the frame have a background picture, texture or gradient (first: ${textured[0].tagName.toLowerCase()}${textured[0].className ? "." + String(textured[0].className).split(" ")[0] : ""}). Keep the product's look inside the drawn screens.`);

    // The switches.
    const optSwitch = document.querySelector('[data-switch="option"]'), sizeSwitch = document.querySelector('[data-switch="size"]');
    const optButtons = optSwitch ? [...optSwitch.querySelectorAll("button")] : [];
    const sizeButtons = sizeSwitch ? [...sizeSwitch.querySelectorAll("button")] : [];
    if (!optSwitch) problems.push('No switch between versions (data-switch="option").');
    else if (optButtons.length < 2) problems.push("The version switch has fewer than two versions.");
    else if (!/^today$/i.test(optButtons[0].textContent.trim())) notes.push("The first version is not Today. Fine only when the screen does not exist yet.");
    if (optButtons.length && !optButtons.some((b) => b.hasAttribute("data-recommended"))) problems.push("No version is marked recommended (data-recommended).");
    const labels = sizeButtons.map((b) => b.textContent.trim().toLowerCase());
    if (!sizeSwitch) problems.push('No Phone/Desk switch (data-switch="size").');
    else if (!labels.includes("phone") || !labels.includes("desk")) problems.push("The size switch does not offer both Phone and Desk.");
    const shots = document.querySelectorAll("[data-screen]");
    if (shots.length !== 1) problems.push(`${shots.length} drawn screens are on the page; show one at a time, switched in place.`);
    const caption = part("caption") || document.querySelector('[data-part="picture"] [data-part="caption"]');
    if (!caption) problems.push('No caption under the picture (data-part="caption").');

    // Layout on first load: beside the question on a laptop, under it on a phone.
    const pic = part("picture");
    if (pic && decision) {
      const p = pic.getBoundingClientRect(), d = decision.getBoundingClientRect();
      if (laptop && !(p.left >= d.right - 1 && p.top < d.bottom)) problems.push("On a laptop the picture is not beside the question.");
      if (phoneWidth && p.top < d.bottom - 1) problems.push("On a phone the picture is not under the question.");
      const sz = part("size");
      if (laptop && sz && p.left >= d.right - 1 && p.bottom - d.bottom > 240 && sz.getBoundingClientRect().top >= p.bottom - 1)
        problems.push("On a laptop the size table waits under the picture, leaving an empty column beside it; put it in the question's column.");
    }

    // Every control the person can press is at least 44 by 44.
    const small = [];
    for (const el of document.querySelectorAll('button, a[href], summary, input, select, textarea, [role="button"], [tabindex]:not([tabindex="-1"])')) {
      if (inScreen(el) || !visible(el)) continue;
      if (el.matches("a") && el.closest("p, li") && !el.closest("nav")) continue; // a link inside a sentence
      const r = el.getBoundingClientRect();
      if (r.width < 44 || r.height < 44) small.push(`${say(el)} (${Math.round(r.width)}x${Math.round(r.height)})`);
    }
    if (small.length) problems.push(`${small.length} controls are under 44 by 44 pixels: ${small.slice(0, 5).join(", ")}.`);

    // Flip through every version at both sizes.
    const sideways = () => document.documentElement.scrollWidth > innerWidth + 1;
    const innerScroll = () => {
      const screen = document.querySelector("[data-screen]"); if (!screen) return null;
      for (const el of [screen, ...screen.querySelectorAll("*")].concat(screen.parentElement ? [screen.parentElement] : [])) {
        const s = getComputedStyle(el);
        if (/(auto|scroll)/.test(s.overflowY) && el.scrollHeight > el.clientHeight + 1) return el;
      }
      return null;
    };
    const startOpt = optButtons.find((b) => b.getAttribute("aria-pressed") === "true");
    const startSize = sizeButtons.find((b) => b.getAttribute("aria-pressed") === "true");
    if (startOpt && !startOpt.hasAttribute("data-recommended")) notes.push("The page does not open on the recommended version.");
    const seen = new Map(), captions = new Set();
    for (const sb of sizeButtons.length ? sizeButtons : [null]) {
      if (sb) { sb.click(); await tick(); }
      const sz = sb ? sb.textContent.trim() : "one size";
      for (const ob of optButtons.length ? optButtons : [null]) {
        if (ob) { ob.click(); await tick(); }
        const label = ob ? ob.textContent.trim() : "The page";
        const name = `${label} at ${sz}`;
        if (sideways()) problems.push(`${name}: the page scrolls sideways at ${W} wide.`);
        if (phoneWidth && /phone/i.test(sz)) { const el = innerScroll(); if (el) problems.push(`${name}: the drawn screen scrolls inside the page; show it at full length.`); }
        const screen = document.querySelector("[data-screen]");
        const html = screen ? screen.innerHTML : "";
        if (!html.trim()) problems.push(`${name}: nothing is drawn.`);
        if (seen.has(`${sz}|${html}`)) problems.push(`${name} draws the same screen as ${seen.get(`${sz}|${html}`)}.`);
        seen.set(`${sz}|${html}`, label);
        const c = caption ? caption.textContent.trim() : "";
        if (caption && !c) problems.push(`${name}: the caption is empty.`);
        if (ob && ob.hasAttribute("data-recommended") && caption && !/recommended/i.test(c)) problems.push(`${name}: the caption does not mark it Recommended.`);
        captions.add(c);
      }
    }
    if (caption && optButtons.length > 1 && captions.size < optButtons.length) problems.push("The caption does not change with the version.");
    if (startSize) { startSize.click(); await tick(); }
    if (startOpt) { startOpt.click(); await tick(); }

    return { width: W, options: optButtons.map((b) => b.textContent.trim()), problems: [...new Set(problems)], notes };
  })();
}

/** The script to hand to the page: one expression that resolves to the result. */
export function pageScript() {
  return `(${check.toString()})({ ORDER: ${JSON.stringify(ORDER)}, hasNumber: ${hasNumber.toString().replace("NUMBER_WORDS", NUMBER_WORDS.toString())}, saysHowToReply: ${saysHowToReply.toString()} })`;
}

const invoked = process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));
if (invoked) console.log(pageScript());
