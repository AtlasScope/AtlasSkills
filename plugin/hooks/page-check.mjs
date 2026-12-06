#!/usr/bin/env node
// The AtlasSkills page check, run by Claude Code after a file is written or an artifact is published.
// It looks only at pages an AtlasSkills skill made: ones that carry the AtlasScope header (data-atlasscope) or are
// decision pages (data-part="answer"). Anything else gets no output at all. It reads the page as text, changes
// nothing and needs no browser, so it covers what text can show; the skills' own browser checks cover the rest.
import fs from "node:fs";
import path from "node:path";
import { realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";

const ORDER = ["answer", "why", "decision", "picture", "size", "detail"];
const NUMBER = /\d|\b(none|no|zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|half|every|all|twice|double)\b/i;
// Script and style bodies are left out so their text is not read as page content. This is for reading, not for
// making HTML safe: nothing here is ever shown or run.
const strip = (h) => h.replace(/<script\b[\s\S]*?<\/script[^>]*>/gi, " ").replace(/<style\b[\s\S]*?<\/style[^>]*>/gi, " ");
const text = (h) => h.replace(/<[^>]+>/g, " ").replace(/&[a-z#0-9]+;/gi, " ").replace(/\s+/g, " ").trim();

/** True when this is a page an AtlasSkills skill made. */
export function isOurs(html) {
  return /data-atlasscope|data-part=["']answer["']|data-switch=["']option["']/.test(String(html || ""));
}

/** Problems a page shows as text. An empty list for a page that is not ours. */
export function checkPage(html) {
  const h = String(html || "");
  if (!isOurs(h)) return [];
  const problems = [];
  const body = strip(h);
  const brand = /<[a-z]+[^>]*\bdata-atlasscope=(["'])(.*?)\1[^>]*>([\s\S]*?)<\/header>/i.exec(h);
  if (!brand) problems.push("No AtlasScope header. Put the skill's assets/atlasscope-header.html first inside <body>.");
  else {
    if (/\{\{TOOL\}\}/.test(brand[0]) || !brand[2].trim()) problems.push("The AtlasScope header still says {{TOOL}}: put the names of the skills that ran there.");
    if (!/AtlasScope/.test(brand[3])) problems.push("The AtlasScope header has lost its wordmark.");
  }
  if (/data-part=["']answer["']/.test(h)) {
    const at = ORDER.map((p) => [p, body.search(new RegExp(`data-part=["']${p}["']`))]);
    for (const [p, i] of at) if (i < 0) problems.push(`Decision page: no ${p} part (data-part="${p}").`);
    const found = at.filter(([, i]) => i >= 0);
    for (let k = 1; k < found.length; k++) if (found[k][1] < found[k - 1][1]) problems.push(`Decision page: the ${found[k][0]} part comes before the ${found[k - 1][0]} part; the order is ${ORDER.join(", ")}.`);
    const why = /data-part=["']why["'][^>]*>([\s\S]*?)<\/(ul|ol)>/i.exec(body);
    if (why) {
      const facts = [...why[1].matchAll(/<li[^>]*>([\s\S]*?)<\/li>/gi)].map((m) => text(m[1]));
      if (facts.length < 2 || facts.length > 4) problems.push(`Decision page: ${facts.length} facts under Why; it needs two to four.`);
      facts.forEach((f, i) => { if (!NUMBER.test(f)) problems.push(`Decision page: fact ${i + 1} under Why has no number.`); });
    }
    const decision = /data-part=["']decision["'][^>]*>([\s\S]*?)<\/(div|section|aside|p)>\s*(<\/div>|<div|<section)/i.exec(body);
    if (decision && !/\b(reply|answer|say|tell me|type)\b/i.test(text(decision[1]) + text(body.slice(body.search(/data-part=["']decision["']/), body.search(/data-part=["']picture["']/))))) problems.push("Decision page: the decision does not say how to reply.");
    if (/<details[^>]*\sopen\b/i.test(body)) problems.push("Decision page: a detail section is open when the page loads.");
    if (!/data-switch=["']option["']/.test(h)) problems.push('Decision page: no switch between Today and the options (data-switch="option").');
    if (!/data-switch=["']size["']/.test(h)) problems.push('Decision page: no Phone/Desk switch (data-switch="size").');
    if (!/data-recommended/.test(h)) problems.push("Decision page: no option is marked recommended (data-recommended).");
  }
  return problems;
}

/** A file name fit to repeat to the agent: its last part, letters, digits and . _ - only, at most 60 characters. */
export function safeName(file) {
  const base = path.basename(String(file)).replace(/[^\w.-]+/g, "_").slice(0, 60);
  return base ? `the page ${base}` : "the page";
}

/** The page a tool call wrote or published, as { name, html }, or null. */
export function pageFrom(input) {
  const tool = input?.tool_name || "", args = input?.tool_input || {};
  const read = (p) => { try { return fs.readFileSync(p, "utf8"); } catch { return null; } };
  if (/publish_version$/.test(tool) && typeof args.content === "string") return { name: "the published artifact", html: args.content };
  if (/publish_files$/.test(tool)) {
    // A list of { as, path }, or a map of served path to source path (as build_proof_sheet.py prints it).
    const raw = args.files;
    const files = Array.isArray(raw) ? raw.filter((f) => f && typeof f === "object")
      : raw && typeof raw === "object" ? Object.entries(raw).map(([as, p]) => ({ as, path: typeof p === "string" ? p : p?.path })) : [];
    const index = files.find((f) => /(^|\/)index\.html?$/i.test(String(f.as || ""))) || files.find((f) => /\.html?$/i.test(String(f.path || "")));
    const html = index?.path ? read(index.path) : null;
    return html ? { name: "the published artifact", html } : null;
  }
  const file = args.file_path || args.path;
  if (typeof file === "string" && /\.html?$/i.test(file)) { const html = read(file); return html ? { name: safeName(file), html } : null; }
  return null;
}

const invoked = process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));
if (invoked) {
  let raw = "";
  try { raw = fs.readFileSync(0, "utf8"); } catch { process.exit(0); }
  let input; try { input = JSON.parse(raw); } catch { process.exit(0); }
  const page = pageFrom(input);
  if (!page || !isOurs(page.html)) process.exit(0);
  const problems = checkPage(page.html);
  const decision = /data-part=["']answer["']/.test(page.html);
  // Only fixed wording and a cleaned file name go back to the agent; no text from inside the page does.
  const lines = problems.length
    ? [`AtlasSkills page check: ${page.name} has ${problems.length} problem${problems.length > 1 ? "s" : ""}. Fix before showing it to the user:`, ...problems.map((p) => `- ${p}`)]
    : decision ? [`AtlasSkills page check: ${page.name} passes the text checks. Before showing it, run the skill's scripts/decision-page.mjs in the open page at 390 and 1280 wide; that covers tap sizes, sideways scrolling and the switches.`] : [];
  if (lines.length) process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: "PostToolUse", additionalContext: lines.join("\n") } }));
}
