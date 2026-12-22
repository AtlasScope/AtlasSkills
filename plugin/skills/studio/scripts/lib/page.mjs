// A designed page is its own Studio session. Keep the exact document and bind only
// intentional edits. Parsing source offsets lets export preserve untouched bytes.
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { FILES, write } from "./session.mjs";

export function pageFields(html) {
  const fields = [];
  const mask = s => " ".repeat(s.length);
  // Count offsets in the original. Raw text is never a field, even when an end tag
  // has whitespace or stray attributes that a browser tolerates.
  const source = html.replace(/<!--[\s\S]*?-->|<script(?=[\s/>])[^>]*>[\s\S]*?<\/script(?=[\s/>])[^>]*>/gi, mask);
  const styles = /<style(?=[\s/>])[^>]*>[\s\S]*?<\/style(?=[\s/>])[^>]*>/gi;
  const content = source.replace(styles, mask);
  const add = (key, kind, value, start, raw) => {
    if (key in Object.prototype) throw new Error(`Reserved Studio field: ${key}`);
    if (fields.some(f => f.key === key)) throw new Error(`Duplicate Studio field: ${key}`);
    const label = key.replaceAll("-", " ").replace(/^./, s => s.toUpperCase());
    fields.push({ key, label, kind, value, start, end: start + raw.length });
  };
  // Accept one literal default per property. No CSS expression or user-supplied selector.
  for (const block of source.matchAll(styles)) {
    for (const decl of block[0].replace(/\/\*[\s\S]*?\*\//g, mask).matchAll(/--studio-([\w-]+)\s*:\s*([^;}]*)(?=[;}])/g)) {
      const [, key, raw] = decl, value = raw.trim();
      if (!/:root\s*\{[^{}]*$/i.test(block[0].slice(0, decl.index)))
        throw new Error(`Declare --studio-${key} on :root so the whole page can update.`);
      if (!/^[a-z][a-z0-9-]{0,39}$/.test(key) || !/^(#[a-f0-9]{6}|\d{1,3}px)$/i.test(value))
        throw new Error(`Use a six-digit hex colour or whole pixels for --studio-${key}.`);
      if (!new RegExp(`var\\(\\s*--studio-${key}\\s*[,)]`).test(html)) throw new Error(`Unused Studio property: ${key}`);
      const color = value.startsWith("#");
      add(key, color ? "color" : "range", color ? value : parseInt(value, 10),
        block.index + decl.index + decl[0].indexOf(value, decl[0].indexOf(":")), value);
    }
  }
  for (const m of content.matchAll(/<([a-z][\w-]*)\s(?:[^<>]*?\s)?data-studio="([a-z][a-z0-9-]{0,39})"[^<>]*>([^<>]*)<\/\1\s*>/gi)) {
    const [, tag, key, raw] = m;
    // A saved page can become the next starting point, including text escaped on export.
    const entities = { amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'" };
    const text = raw.replace(/&(amp|lt|gt|quot|#39);/g, (_, token) => entities[token]);
    if (!/^(h[1-6]|span|p|a|button|b|i|em|strong|small|label|li|div|figcaption)$/i.test(tag)
      || !/^[a-z][a-z0-9-]*$/.test(key) || /[\r\n]|&(?!(?:amp|lt|gt|quot|#39);)(?:#\d+|#x[\da-f]+|\w+);/i.test(raw) || text.length > 400)
      throw new Error(`Use a simple element with one line of literal text for ${key}.`);
    const start = m.index + m[0].indexOf(">") + 1;
    if (html.slice(start, start + raw.length) !== raw)
      throw new Error(`Keep scripts, styles and comments outside the editable text for ${key}.`);
    add(key, "text", text, start, raw);
  }
  if (fields.filter(f => f.kind === "text").length !== (content.match(/\sdata-studio\s*=/gi) || []).length)
    throw new Error('Use data-studio="name" on a text-only element. Give each one a unique lowercase name.');
  if (!fields.length) throw new Error("Give this page at least one editable --studio- property or data-studio field.");
  return fields.sort((a, b) => a.start - b.start);
}

export function pageProject({ html, name, id, project }) {
  if (!/<head>/i.test(html) || !/<\/head>/i.test(html)) throw new Error("Give the page an explicit <head> and </head>.");
  const fields = pageFields(html);
  const revision = createHash("sha256").update(JSON.stringify([project, id, name, html])).digest("hex").slice(0, 16);
  return { id: `envision-${revision}`, name: project, noun: name,
    specRules: `Use the complete Envision page “${name}” (${id}.html, revision ${revision}) as the baseline. Preserve its structure, content, interactions and responsive rules except for the requested changes.`,
    page: { html, name, id, revision, fields } };
}

export function createPage(dir, project) {
  // A rebuild must never replace the original, an edited session or a legacy folder.
  const config = "const PROJECT=" + JSON.stringify(project).replaceAll("<", "\\u003c") + ";\n";
  if (fs.existsSync(dir)) {
    if (!fs.lstatSync(dir).isDirectory()
      || !["index.html", FILES.meta, FILES.project].every(file => fs.lstatSync(path.join(dir, file), { throwIfNoEntry: false })?.isFile())
      || fs.readFileSync(path.join(dir, FILES.project), "utf8") !== config)
      throw new Error(`Studio folder already in use: ${path.basename(dir)}. Use a new folder.`);
    return;
  }
  fs.mkdirSync(dir);
  fs.writeFileSync(path.join(dir, FILES.meta), JSON.stringify({ modules: ["page"] }) + "\n");
  fs.writeFileSync(path.join(dir, FILES.project), config);
  const { problems } = write(dir);
  if (problems.length) throw new Error(problems.join("\n"));
}
