#!/usr/bin/env node
// The AtlasScope page and its evidence contract live in Keen. A skill can be installed on its own, so another
// skill that publishes to the page carries its own copy of these files rather than importing from Keen.
//
//   node scripts/sync-page.mjs <skill-dir>            copy Keen's page files into that skill (scripts/ and references/)
//   node scripts/sync-page.mjs <skill-dir> decision   copy the decision page instead: its rule, template and check
//   node scripts/sync-page.mjs <skill-dir> brand      copy the AtlasScope header every page a skill makes carries
//
//   node scripts/sync-page.mjs <skill-dir> inspect    copy the read-only browser instruments
//
// scripts/check-catalog.mjs fails when any copy differs from Keen's.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const SKILLS = "plugin/skills";
export const KEEN = `${SKILLS}/keen`;
export const FILES = ["scripts/worksheet.mjs", "scripts/evidence.mjs", "references/evidence.md"];
// The decision page a run that chains skills ends on (references/decision-page.md). A skill carries it when it has the rule.
export const DECISION_FILES = ["references/decision-page.md", "scripts/decision-page.mjs", "assets/decision-page.html"];
export const BRAND_FILES = ["assets/atlasscope-header.html"];
const INSPECT_FILES = ["scripts/measure.mjs", "scripts/frame.mjs", "scripts/phone.mjs", "scripts/fingerprint.mjs"];
const GROUPS = [
  { files: INSPECT_FILES, marker: "scripts/frame.mjs", arg: " inspect" },
  { files: FILES, marker: "scripts/evidence.mjs", arg: "" },
  { files: DECISION_FILES, marker: "references/decision-page.md", arg: " decision" },
  { files: BRAND_FILES, marker: "assets/atlasscope-header.html", arg: " brand" },
];

/** Copy Keen's page files into a skill folder. Returns the files written, relative to the skill. */
export function syncPage(skillDir, root = repo, files = FILES) {
  const dir = path.resolve(skillDir);
  if (dir === path.join(root, KEEN)) throw new Error("That is Keen itself: its files are the originals.");
  if (!fs.existsSync(path.join(dir, "SKILL.md"))) throw new Error(`${skillDir} is not a skill folder (it has no SKILL.md).`);
  for (const rel of files) {
    fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
    fs.copyFileSync(path.join(root, KEEN, rel), path.join(dir, rel));
  }
  return files;
}

/** Every copy of a page file outside Keen that differs from Keen's, with the command that fixes it. */
export function drift(root = repo) {
  const out = [];
  const skills = path.join(root, SKILLS);
  const dirs = (p) => (fs.existsSync(p) ? fs.readdirSync(p, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name) : []);
  for (const skill of dirs(skills)) {
    const rel = `${SKILLS}/${skill}`;
    if (rel === KEEN) continue;
    // Only a skill that carries a group's marker is a copy; another skill may have its own references/evidence.md.
    for (const { files, marker, arg } of GROUPS) {
      if (!fs.existsSync(path.join(root, rel, marker))) continue;
      for (const file of files) {
        const copy = path.join(root, rel, file);
        if (!fs.existsSync(copy)) out.push(`${rel}/${file} is missing. Run: node scripts/sync-page.mjs ${rel}${arg}`);
        else if (!fs.readFileSync(copy).equals(fs.readFileSync(path.join(root, KEEN, file)))) out.push(`${rel}/${file} differs from Keen's copy. Run: node scripts/sync-page.mjs ${rel}${arg}`);
      }
    }
  }
  return out;
}

/**
 * Every file in a skill that builds an HTML page and does not carry the AtlasScope header. A page builder either
 * writes the header itself (data-atlasscope) or reads assets/atlasscope-header.html, which the skill must then carry.
 */
export function unbranded(root = repo) {
  const out = [];
  const skills = path.join(root, SKILLS);
  const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
    const p = path.join(dir, d.name);
    if (d.isDirectory()) return d.name === "tests" || d.name === "node_modules" ? [] : walk(p);
    return /\.(mjs|js|cjs|py|html)$/.test(d.name) ? [p] : [];
  });
  if (!fs.existsSync(skills)) return out;
  for (const skill of fs.readdirSync(skills, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name)) {
    const dir = path.join(skills, skill);
    for (const file of walk(dir)) {
      const text = fs.readFileSync(file, "utf8");
      if (!/<!doctype html/i.test(text)) continue;
      const rel = path.relative(root, file);
      if (text.includes("atlasscope-header.html")) {
        if (!fs.existsSync(path.join(dir, "assets/atlasscope-header.html"))) out.push(`${rel} reads the AtlasScope header, but ${SKILLS}/${skill} does not carry it. Run: node scripts/sync-page.mjs ${SKILLS}/${skill} brand`);
      } else if (!text.includes("data-atlasscope")) out.push(`${rel} builds a page without the AtlasScope header. Read assets/atlasscope-header.html into it (node scripts/sync-page.mjs ${SKILLS}/${skill} brand).`);
    }
  }
  return out;
}

if (process.argv[1] && import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href) {
  const target = process.argv[2];
  if (!target) { console.error("Usage: node scripts/sync-page.mjs <skill-dir>"); process.exit(2); }
  const files = { decision: DECISION_FILES, brand: BRAND_FILES, inspect: INSPECT_FILES }[process.argv[3]] || FILES;
  try { for (const rel of syncPage(target, repo, files)) console.log(`COPIED: ${rel}`); } catch (error) { console.error(error.message); process.exit(1); }
}
