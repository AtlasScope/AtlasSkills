#!/usr/bin/env node
// Package human-readable directions and complete pages. The design stays in the agent's hands.
import fs from "node:fs";
import path from "node:path";
import { Script } from "node:vm";

const asset = name => fs.readFileSync(new URL("../assets/" + name, import.meta.url), "utf8");
const adapter = new URL("../../studio/scripts/lib/page.mjs", import.meta.url);
const marker = "<!-- Envision comparison -->";

function label(value, what) {
  if (typeof value !== "string" || !value.trim()) throw new Error(`Give each ${what} a value.`);
  return value.trim();
}
function read(file) {
  if (!fs.lstatSync(file).isFile()) throw new Error(`Expected a regular file for ${path.basename(file)}.`);
  return fs.readFileSync(file, "utf8");
}

// Catch common portability mistakes. The author supplies trusted local prototypes, never arbitrary sites.
function checkPage(html, file) {
  if (!/^\s*<!doctype\s+html\s*>\s*<html\b[^>]*>\s*<head>/i.test(html)
      || !/<\/head>\s*<body\b[^>]*>[\s\S]*<\/body>\s*<\/html>\s*$/i.test(html))
    throw new Error(`${file} needs a complete page with a doctype, html, head and body.`);
  if (/<(?:base|iframe|object|embed)\b|<meta\b[^>]*http-equiv|<script\b[^>]*\bsrc\s*=|<[\w-]+\s(?:[^<>]*?\s)?(?:srcset|action|formaction)\s*=|@import\b/i.test(html)
      || /<[\w-]+\s(?:[^<>]*?\s)?(?:src|(?:xlink:)?href)\s*=\s*(?!["'](?:#|data:))\S|url\(\s*(?!["']?(?:#|data:))\S/i.test(html))
    throw new Error(`Keep ${file} self-contained. Inline its assets and actions.`);
  for (const [, code] of html.matchAll(/<script\s*>([\s\S]*?)<\/script(?=[\s/>])[^>]*>/gi))
    try { new Script(code, { filename: file }); } catch (err) { throw new Error(`${file}: ${err.message}`); }
}

async function build(folder) {
  const dir = path.resolve(folder);
  const output = path.join(dir, "index.html");
  const old = fs.lstatSync(output, { throwIfNoEntry: false });
  if (old && (!old.isFile() || old.nlink !== 1 || !read(output).startsWith(marker)))
    throw new Error("That index.html is already in use. Choose a fresh preview folder.");
  const spec = JSON.parse(read(path.join(dir, "envision.json")));
  const project = label(spec.project, "project");
  if (!Array.isArray(spec.directions) || !spec.directions.length || spec.directions.length > 3)
    throw new Error("Give the comparison one to three directions.");
  const studio = fs.existsSync(adapter) ? await import(adapter.href) : null;
  const ids = new Set();
  const directions = spec.directions.map(item => {
    const id = label(item.id, "direction ID");
    if (!/^[a-z][a-z0-9-]{0,47}$/.test(id) || id === "index" || ids.has(id))
      throw new Error(`Use a unique lowercase ID other than index. Check “${id}”.`);
    ids.add(id);
    const file = id + ".html", html = read(path.join(dir, file));
    checkPage(html, file);
    const entry = { id, html, project, name: label(item.name, "name"), idea: label(item.idea, "idea"), tradeoff: label(item.tradeoff, "tradeoff") };
    if (studio) {
      try { entry.session = studio.pageProject(entry); }
      catch (err) { throw new Error(`${file}: ${err.message}`); }
    }
    return entry;
  });
  const recommended = spec.recommended ?? (directions.length === 1 ? directions[0].id : null);
  if (!ids.has(recommended)) throw new Error("Set recommended to the ID of one direction.");
  for (const d of directions) {
    if (!studio) break;
    d.folder = `studio-${d.id}-${d.session.page.revision}`;
    studio.createPage(path.join(dir, d.folder), d.session);
    delete d.session;
  }
  const data = JSON.stringify({ project, recommended, directions }).replaceAll("<", "\\u003c");
  const header = asset("atlasscope-header.html").replaceAll("{{TOOL}}", "Envision");
  const gallery = asset("gallery.html").replace("<!-- atlasscope-header.html -->", () => header)
    .replace("/* comparison */", () => data);
  fs.writeFileSync(output, marker + "\n" + gallery);
  console.log(output);
  if (!studio) console.log("Comparison only. Install Studio alongside Envision for whole-page editing.");
  else for (const d of directions) console.log(`${d.name} → ${path.join(dir, d.folder)}`);
}

try {
  if (process.argv.length !== 4 || process.argv[2] !== "build") throw new Error("Usage: node envision.mjs build <folder>");
  await build(process.argv[3]);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
