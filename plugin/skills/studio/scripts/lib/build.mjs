// Builds a studio page: one self-contained HTML file from the skill's src/ files, plus the four parts a session
// keeps as its own files (project.js, more.js, more.css, more.svg; see session.mjs).
//
// src/studio/ is the shared shell. Every other folder in src/ that has a files.json is a module (one kind of
// studio: button, palette, type). A page is built with one or more modules and carries only those; it records which in a meta tag.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SRC = fileURLToPath(new URL("../../src/", import.meta.url));
const read = (f) => fs.readFileSync(path.join(SRC, f), "utf8");
const b64 = (f) => fs.readFileSync(path.join(SRC, f)).toString("base64");

/* AtlasScope's own identity for the studio's frame, the same in every project: the official lockup and symbol, the
   favicon, and Geist (a Latin subset, SIL Open Font License, fonts/OFL.txt) embedded so the page needs no network. */
const svgInner = (f, cls) => read(f).replace(/<title>[^<]*<\/title>/, "").replace(/^<svg /, `<svg class="${cls}" aria-hidden="true" focusable="false" `).replace(/ width="[^"]*" height="[^"]*"/, "").trim();
function brand() {
  return {
    fonts: `@font-face{font-family:"Studio Geist";src:url(data:font/woff2;base64,${b64("studio/fonts/geist-sans.woff2")}) format("woff2");font-weight:100 900;font-display:block}\n`
      + `@font-face{font-family:"Studio Geist Mono";src:url(data:font/woff2;base64,${b64("studio/fonts/geist-mono.woff2")}) format("woff2");font-weight:100 900;font-display:block}\n`,
    icon: `<link rel="icon" type="image/svg+xml" href="data:image/svg+xml;base64,${b64("studio/brand/icon.svg")}">`,
    logo: svgInner("studio/brand/lockup.svg", "aslogo aslogo--full") + svgInner("studio/brand/symbol.svg", "aslogo aslogo--mark"),
  };
}

/** Every module in src/: { id: { name, css: [], js: [] } }, in a steady order with button first. */
export function modules({ hasPage = false } = {}) {
  const out = {};
  const ids = fs.readdirSync(SRC, { withFileTypes: true })
    .filter((d) => d.isDirectory() && d.name !== "studio" && fs.existsSync(path.join(SRC, d.name, "files.json")))
    .map((d) => d.name)
    .sort((a, b) => (a === "button" ? -1 : b === "button" ? 1 : a.localeCompare(b)));
  for (const id of ids) {
    const f = JSON.parse(read(`${id}/files.json`));
    if (f.requiresPage && !hasPage) continue;
    out[id] = { name: String(f.name || id), order: +f.order || 50, css: (f.css || []).map((x) => `${id}/${x}`), js: (f.js || []).map((x) => `${id}/${x}`) };
  }
  return out;
}
/** Checks a list of module ids, and puts them in the order the page shows them. */
export function pickModules(wanted, all = modules()) {
  const ids = [...new Set((wanted && wanted.length ? wanted : ["button"]).map((x) => String(x).trim().toLowerCase()).filter(Boolean))];
  const bad = ids.filter((id) => !all[id]);
  if (bad.length) throw new Error(`No such studio: ${bad.join(", ")}. Available: ${Object.keys(all).join(", ")}.`);
  return ids.sort((a, b) => all[a].order - all[b].order);
}

const SHELL_CSS = ["studio/studio.css", "studio/scene.css", "studio/kit.css"];
const SHELL_HEAD = ["studio/core.js", "studio/kit.js"];
const SHELL_TAIL = ["studio/controls.js", "studio/state.js", "studio/scene.js", "studio/frame.js", "studio/panel.js", "studio/connection.js", "studio/events.js", "studio/boot.js"];

/** The colour maths (an ES module with no imports), wrapped so its names do not meet the page's. */
function colourJs() {
  const code = read("studio/colour.mjs");
  const names = [...code.matchAll(/^export (?:const|function) ([A-Za-z0-9_]+)/gm)].map((m) => m[1]);
  return `const COLOUR = (() => {\n${code.replace(/^export /gm, "")}\nreturn { ${names.join(", ")} };\n})();`;
}

// The added CSS and icons in a page, each from its start marker up to (not including) its end marker.
export const REGIONS = {
  moreCss: ['<style id="more-css">', "</style>"],
  icons: ["<!-- MORE ICONS", "</defs>"],
};
export function grab(html, [start, end]) {
  const i = html.indexOf(start);
  if (i < 0) return null;
  const j = html.indexOf(end, i);
  return j < 0 ? null : html.slice(i, j);
}
/** The modules a built page was made with. A page from before modules existed is a button studio. */
export function modulesOf(html) {
  const m = /<meta name="studio-modules" content="([a-z0-9,-]*)">/.exec(html);
  return m && m[1] ? m[1].split(",") : ["button"];
}

/* A page is compiled for each session from src/: the shared shell plus only the studios that session shows. That is
   plain concatenation and takes milliseconds, so nothing is prebuilt. A session's own files live beside its page
   (see session.mjs). */
export function compile({ modules: wanted, keep = {} } = {}) {
  // A page is a regular Studio subject, available only with a supplied document.
  const all = modules({ hasPage: wanted?.includes("page") });
  const ids = pickModules(wanted, all);
  const icons = read("studio/icons.svg");
  const iconsAt = icons.indexOf(REGIONS.icons[0]);
  const parts = {
    moreCss: keep.moreCss ?? '<style id="more-css">\n/* MORE CSS: the agent adds the classes for new choices here (see SKILL.md, "Add more choices"). */\n',
    icons: keep.icons ?? icons.slice(iconsAt),
    project: keep.project ?? "<script>\n" + read("project.js"),
    more: keep.more ?? "<script>\n" + read("more.js"),
  };
  const id = brand();
  const palette = ids.includes("palette") || ids.includes("page");
  const css = id.fonts + [...SHELL_CSS, ...(palette ? ["studio/palette.css"] : []), ...ids.flatMap((id) => all[id].css)].map(read).join("\n");
  const files = [...SHELL_HEAD, ...(palette ? ["studio/palette.js"] : []), ...ids.flatMap((id) => all[id].js), ...SHELL_TAIL];
  // Modules other than the button keep their names to themselves: each file runs in its own function scope, so a helper
  // it declares can never replace one of the shell's (the page is not strict code, so a block alone does not do that).
  const own = (f) => !f.startsWith("studio/") && !f.startsWith("button/");
  const js = [`/* ---- studio/colour.mjs (the colour maths) ---- */\n${colourJs()}`, ...files.map((f) => `/* ---- ${f} ---- */\n${own(f) ? `(() => {\n${read(f)}\n})();` : read(f)}`)].join("\n");
  if (/<\/script/i.test(js) || /<\/style/i.test(css)) throw new Error("A src file contains a closing script or style tag.");
  // Every AtlasSkills page carries the AtlasScope header; the studio's is in studio/body.html.
  if (!read("studio/body.html").includes("data-atlasscope")) throw new Error("studio/body.html lost its AtlasScope header (data-atlasscope).");
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="studio-modules" content="${ids.join(",")}">
<meta name="studio-available" content="${Object.entries(all).map(([id, m]) => id + ":" + m.name.replace(/[,:"<>&]/g, "")).join(",")}">
<title>Studio</title>
${id.icon}
<style>
${css}</style>
${parts.moreCss}</style></head><body>
<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
${icons.slice(0, iconsAt)}${parts.icons}</defs></svg>
${read("studio/body.html").replace("<!-- LOGO -->", id.logo)}
${parts.project}</script>
${parts.more}</script>
<script>
/* ===== ENGINE: built from the studio skill's src/ folder. Edit it there, then run \`studio.mjs refresh\`. ===== */
${js}</script></body></html>
`;
}

/**
 * The same page as claude.ai publishes it: the Artifact tool wraps a file in its own doctype, head and body, so this
 * drops ours and keeps everything inside, with the title named after the project. Throws if the page is not one
 * this skill built.
 */
export function cloudPage(html, title) {
  const head = /^<!doctype html>\s*<html[^>]*><head><meta charset="utf-8">\s*<meta name="viewport"[^>]*>\s*(<meta name="studio-[a-z]+"[^>]*>\s*)*<title>[^<]*<\/title>\s*/i;
  const tail = /<\/body><\/html>\s*$/i;
  if (!head.test(html) || !tail.test(html) || !html.includes("</style></head><body>")) throw new Error("This index.html does not have the structure the skill builds; run refresh first.");
  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");
  const meta = (html.match(/<meta name="studio-(?:modules|available)"[^>]*>/g) || []).join("\n");
  return `<title>${esc(title)}</title>\n${meta}\n` + html.replace(head, "").replace("</style></head><body>", "</style>").replace(tail, "\n");
}
