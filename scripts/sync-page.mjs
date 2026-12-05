#!/usr/bin/env node
// The AtlasScope page and its evidence contract live in Keen. A skill can be installed on its own, so another
// skill that publishes to the page carries its own copy of these files rather than importing from Keen.
//
//   node scripts/sync-page.mjs <skill-dir>            copy Keen's page files into that skill (scripts/ and references/)
//   node scripts/sync-page.mjs <skill-dir> decision   copy the decision page instead: its rule, template and check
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
const GROUPS = [
  { files: FILES, marker: "scripts/evidence.mjs", arg: "" },
  { files: DECISION_FILES, marker: "references/decision-page.md", arg: " decision" },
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

if (process.argv[1] && import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href) {
  const target = process.argv[2];
  if (!target) { console.error("Usage: node scripts/sync-page.mjs <skill-dir>"); process.exit(2); }
  const files = process.argv[3] === "decision" ? DECISION_FILES : FILES;
  try { for (const rel of syncPage(target, repo, files)) console.log(`COPIED: ${rel}`); } catch (error) { console.error(error.message); process.exit(1); }
}
