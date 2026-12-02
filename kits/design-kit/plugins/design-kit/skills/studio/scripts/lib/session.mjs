// A studio session is a folder of small files the agent edits, and one page assembled from them:
//
//   studio.json   { "modules": ["button", "palette"] }   the studios in this session
//   project.js    const PROJECT = {...}                  what the studio knows about the project
//   more.js       const MORE = {...}; const MORE_JS = {} choices the agent added when asked for more
//   more.css      CSS for those choices
//   more.svg      <symbol> icons for those choices (optional)
//   index.html    assembled: the shared shell, only the studios named in studio.json, and the four files above.
//                 Never edited by hand; `check`, the server and `refresh` rewrite it.
//
// So the agent reads and writes a few kilobytes, never the page, and a session carries only the studios it uses.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { compile, pickModules, grab, REGIONS, modulesOf } from "./build.mjs";
import { checkHtml, scriptsOf } from "./check.mjs";

const SRC = fileURLToPath(new URL("../../src/", import.meta.url));
export const FILES = { project: "project.js", more: "more.js", moreCss: "more.css", icons: "more.svg", meta: "studio.json" };
const at = (dir, f) => path.join(dir, f);
const readOr = (f, d) => { try { return fs.readFileSync(f, "utf8"); } catch { return d; } };

// Keys in the PROJECT template every session gets; the button's own keys only come with the button studio, and each
// other studio's key only with that studio.
const SHARED = new Set(["id", "name", "noun", "brand", "pageBg", "font", "fontCss", "labels", "secondary", "system", "specRules", "sources", "context"]);
const BUTTON = new Set(["measured", "startName", "column", "subs", "action", "choices", "afterNote", "dropSteps", "today"]);

/** The PROJECT block for these studios: the template in src/project.js, keeping only the keys they read. */
export function projectTemplate(ids) {
  const lines = readOr(path.join(SRC, "project.js"), "").split("\n");
  const out = [];
  for (const line of lines) {
    const m = /^\s{2}([A-Za-z]+):/.exec(line);
    if (!m) { out.push(line); continue; }
    const k = m[1];
    if (SHARED.has(k) || (BUTTON.has(k) && ids.includes("button")) || ids.includes(k)) out.push(line);
  }
  return out.join("\n");
}

const MORE_TEMPLATE = () => readOr(path.join(SRC, "more.js"), "const MORE={\n};\nconst MORE_JS={confirm:{},split:{}};\n");
const CSS_HEAD = "/* MORE CSS: classes for the choices in more.js (see references/more.md). */\n";
const SVG_HEAD = "<!-- MORE ICONS: <symbol id=\"i-NAME\" viewBox=\"0 0 24 24\"> for new icon choices -->\n";

export const isSession = (dir) => fs.existsSync(at(dir, FILES.project)) && fs.existsSync(at(dir, FILES.meta));
export const sessionModules = (dir) => { try { return JSON.parse(readOr(at(dir, FILES.meta), "{}")).modules || ["button"]; } catch { return ["button"]; } };
/** Every file a session is built from: the server watches these. */
export const sources = (dir) => Object.values(FILES).map((f) => at(dir, f));

// A session file is placed inside a <script> or <style> element. Text in it that would close the element, or
// open an HTML comment, is written so the browser reads it as part of the file. Inside a JavaScript string or
// regular expression "<\/" means the same as "</", so a working file keeps working.
const inScript = (text) => text.replace(/<\/(script)/gi, "<\\/$1").replace(/<!--/g, "<\\!--");
const inStyle = (text) => text.replace(/<\/(style)/gi, "<\\/$1");

/** The page for a session folder, built from its files and the skill's current src/. */
export function assemble(dir, modules = sessionModules(dir)) {
  return compile({
    modules,
    keep: {
      project: "<script>\n" + inScript(readOr(at(dir, FILES.project), "const PROJECT={};\n")),
      more: "<script>\n" + inScript(readOr(at(dir, FILES.more), MORE_TEMPLATE())),
      moreCss: '<style id="more-css">\n' + inStyle(readOr(at(dir, FILES.moreCss), "")),
      icons: SVG_HEAD + readOr(at(dir, FILES.icons), ""),
    },
  });
}

/** Writes a new session for these studios. */
export function create(dir, wanted) {
  const ids = pickModules(wanted);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(at(dir, FILES.meta), JSON.stringify({ modules: ids }) + "\n");
  fs.writeFileSync(at(dir, FILES.project), projectTemplate(ids));
  fs.writeFileSync(at(dir, FILES.more), MORE_TEMPLATE());
  fs.writeFileSync(at(dir, FILES.moreCss), CSS_HEAD);
  return ids;
}

/** Adds studios to a session; each one's keys from the template go in just before PROJECT's closing brace. */
export function addModules(dir, more) {
  const before = sessionModules(dir), ids = pickModules([...before, ...more]);
  const added = ids.filter((x) => !before.includes(x));
  const f = at(dir, FILES.project);
  let p = readOr(f, "");
  const fresh = projectTemplate(added).split("\n").filter((l) => {
    const m = /^\s{2}([A-Za-z]+):/.exec(l);
    return m && !SHARED.has(m[1]) && !new RegExp(`^\\s*${m[1]}\\s*:`, "m").test(p);
  });
  if (fresh.length) {
    const close = p.search(/\n\s*\};?\s*$/);
    if (close < 0) throw new Error("Could not find the end of PROJECT in project.js; add the new studio's part by hand.");
    // the line before the new keys needs its comma (a trailing comma is fine in JavaScript)
    const lines = p.slice(0, close).split("\n");
    for (let i = lines.length - 1; i >= 0; i--) {
      const [code, ...comment] = lines[i].split("//");
      if (!code.trim()) continue;
      if (!/[,{]\s*$/.test(code)) lines[i] = code.replace(/\s*$/, ",") + (comment.length ? " //" + comment.join("//") : "");
      break;
    }
    p = lines.join("\n") + "\n" + fresh.map((l) => l.replace(/,?(\s*\/\/.*)?$/, (all, c) => "," + (c || ""))).join("\n") + p.slice(close);
    fs.writeFileSync(f, p);
  }
  fs.writeFileSync(at(dir, FILES.meta), JSON.stringify({ modules: ids }) + "\n");
  return ids;
}

/**
 * A folder made before sessions had their own files keeps everything in index.html. Split it once: the four parts
 * become files, the old page is kept in .studio/, and the page is assembled from now on. Returns true if it split.
 */
export function migrate(dir) {
  if (isSession(dir)) return false;
  const f = at(dir, "index.html");
  if (!fs.existsSync(f)) return false;
  const html = fs.readFileSync(f, "utf8");
  const part = (name) => { const p = grab(html, REGIONS[name]); if (p == null) throw new Error(`Could not find ${REGIONS[name][0]} in ${f}; it was not made by this skill.`); return p; };
  const [project, more] = scriptsOf(html).map((x) => x.replace(/^\n/, ""));
  if (more == null) throw new Error(`${f} does not have the project and choices scripts this skill writes.`);
  const css = part("moreCss").replace(/^<style id="more-css">\n?/, ""), icons = part("icons").replace(/^<!-- MORE ICONS[\s\S]*?-->\n?/, "");
  fs.mkdirSync(at(dir, ".studio"), { recursive: true });
  fs.copyFileSync(f, at(dir, ".studio/index.before-split.html"));
  fs.writeFileSync(at(dir, FILES.project), project);
  fs.writeFileSync(at(dir, FILES.more), more);
  fs.writeFileSync(at(dir, FILES.moreCss), css);
  if (icons.trim()) fs.writeFileSync(at(dir, FILES.icons), icons);
  fs.writeFileSync(at(dir, FILES.meta), JSON.stringify({ modules: modulesOf(html) }) + "\n");
  return true;
}

/** Assembles and checks a session; writes index.html only when it passes. Returns { html, problems }. */
export function write(dir) {
  const html = assemble(dir);
  const problems = checkHtml(html);
  if (!problems.length) fs.writeFileSync(at(dir, "index.html"), html);
  return { html, problems };
}
