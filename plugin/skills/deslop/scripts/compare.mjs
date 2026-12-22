#!/usr/bin/env node
// One offline comparison, with the same scale for both views. No server or project dependencies.
import { readFileSync, realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";

function png(file) {
  const bytes = readFileSync(file);
  if (bytes.length < 33 || bytes.toString("hex", 0, 8) !== "89504e470d0a1a0a" ||
      bytes.toString("ascii", 12, 16) !== "IHDR") throw new Error("Supply PNG screenshots.");
  const width = bytes.readUInt32BE(16), height = bytes.readUInt32BE(20);
  if (!width || !height) throw new Error("Empty capture.");
  return { width, height, image: "data:image/png;base64," + bytes.toString("base64") };
}

const escape = text => text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");

export function compare(before, after, title, was, now) {
  if (![before, after, title, was, now].every(v => v?.trim())) {
    throw new Error("Usage: node compare.mjs before.png after.png 'Outcome' 'Before description' 'After description'");
  }
  const a = png(before), b = png(after);
  if (a.width !== b.width || a.height !== b.height) {
    throw new Error("Use matching viewport captures at the same pixel dimensions.");
  }
  const brand = readFileSync(new URL("../assets/atlasscope-header.html", import.meta.url), "utf8")
    .replaceAll("{{TOOL}}", "Deslop");
  const view = (name, shot, detail) => `<figure class="${name.toLowerCase()}">
    <figcaption><strong>${name}</strong> ${escape(detail)}</figcaption>
    <img width="${shot.width}" height="${shot.height}" src="${shot.image}" alt="${escape(detail)}">
  </figure>`;
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escape(title)} · Deslop</title>
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; base-uri 'none'">
<style>
*{box-sizing:border-box}body{margin:0;background:#f7f8fa;color:#17191d;font:16px/1.5 system-ui,sans-serif;--line:#d5d9df;--accent:#185ac9}
main{width:90%;max-width:1500px;margin:clamp(20px,4vw,52px) auto}
h1{max-width:34ch;font-size:clamp(24px,3vw,42px);line-height:1.12;letter-spacing:-.035em;margin:0 0 .65em}
fieldset{margin:0;padding:0;border:0;min-width:0}
legend,input{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
label{display:inline-block;padding:11px 13px;cursor:pointer;border-bottom:2px solid transparent}
input:checked+label{color:var(--accent);border-color:currentColor;font-weight:650}
input:focus-visible+label{outline:2px solid var(--accent);outline-offset:2px}
section{display:grid;grid-template-columns:minmax(0,1fr);gap:20px;border-top:1px solid var(--line);padding-top:20px}
figure{display:grid;grid-template-rows:subgrid;grid-row:span 2;gap:12px;margin:0;min-width:0}
figcaption{overflow-wrap:anywhere}strong{margin-right:.45em}img{display:block;width:100%;height:auto;max-width:${a.width}px}
#before:checked~section .after,#after:checked~section .before{display:none}
@media(min-width:760px){#both:checked~section{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(prefers-color-scheme:dark){body{background:#101215;color:#f5f6f8;--line:#353940;--accent:#8ebdff}}
</style></head><body>${brand}<main><h1>${escape(title)}</h1>
<fieldset><legend>Compare the same screen</legend>
<input type="radio" name="view" id="both" checked><label for="both">Both</label>
<input type="radio" name="view" id="before"><label for="before">Before</label>
<input type="radio" name="view" id="after"><label for="after">After</label>
<section>${view("Before", a, was)}${view("After", b, now)}</section></fieldset></main></body></html>`;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === realpathSync(process.argv[1])) {
  console.log(compare(...process.argv.slice(2)));
}
