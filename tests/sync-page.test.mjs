// A copy of Keen's page files in another skill that drifts from Keen's is caught, and the sync fixes it.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { FILES, DECISION_FILES, KEEN, drift, syncPage } from "../scripts/sync-page.mjs";

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

test("a drifted copy of the page is reported with the command that fixes it, and the sync fixes it", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "sync-page-"));
  for (const rel of FILES) fs.cpSync(path.join(repo, KEEN, rel), path.join(root, KEEN, rel));
  const skill = "plugin/skills/probe";
  fs.mkdirSync(path.join(root, skill), { recursive: true });
  fs.writeFileSync(path.join(root, skill, "SKILL.md"), "---\nname: probe\n---\n");
  assert.deepEqual(drift(root), [], "a skill with no copy is fine");

  assert.deepEqual(syncPage(path.join(root, skill), root), FILES);
  assert.deepEqual(drift(root), []);
  fs.appendFileSync(path.join(root, skill, "scripts/evidence.mjs"), "\n// edited by hand\n");
  fs.writeFileSync(path.join(root, skill, "references/evidence.md"), "old guidance\n");
  assert.deepEqual(drift(root), [
    `${skill}/scripts/evidence.mjs differs from Keen's copy. Run: node scripts/sync-page.mjs ${skill}`,
    `${skill}/references/evidence.md differs from Keen's copy. Run: node scripts/sync-page.mjs ${skill}`,
  ]);
  syncPage(path.join(root, skill), root);
  assert.deepEqual(drift(root), []);
  assert.throws(() => syncPage(path.join(root, KEEN), root), /Keen itself/);
  assert.throws(() => syncPage(path.join(root, "plugin"), root), /not a skill folder/);
});

test("a skill that carries the decision page rule must carry its template and check, matching Keen's", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "sync-decision-"));
  for (const rel of DECISION_FILES) fs.cpSync(path.join(repo, KEEN, rel), path.join(root, KEEN, rel));
  const skill = "plugin/skills/probe";
  fs.mkdirSync(path.join(root, skill, "references"), { recursive: true });
  fs.writeFileSync(path.join(root, skill, "SKILL.md"), "---\nname: probe\n---\n");
  fs.copyFileSync(path.join(repo, KEEN, "references/decision-page.md"), path.join(root, skill, "references/decision-page.md"));
  assert.deepEqual(drift(root), [
    `${skill}/scripts/decision-page.mjs is missing. Run: node scripts/sync-page.mjs ${skill} decision`,
    `${skill}/assets/decision-page.html is missing. Run: node scripts/sync-page.mjs ${skill} decision`,
  ]);
  assert.deepEqual(syncPage(path.join(root, skill), root, DECISION_FILES), DECISION_FILES);
  assert.deepEqual(drift(root), []);
});

test("a skill that builds a page without the AtlasScope header is caught", async () => {
  const { unbranded } = await import("../scripts/sync-page.mjs");
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "sync-brand-"));
  const skill = "plugin/skills/probe";
  fs.mkdirSync(path.join(root, skill, "scripts"), { recursive: true });
  fs.writeFileSync(path.join(root, skill, "scripts/page.mjs"), "export const page = () => `<!doctype html><body>hi</body>`;\n");
  assert.match(unbranded(root)[0], /builds a page without the AtlasScope header/);
  fs.writeFileSync(path.join(root, skill, "scripts/page.mjs"), "const h = 'atlasscope-header.html';\nexport const page = () => `<!doctype html><body>${h}</body>`;\n");
  assert.match(unbranded(root)[0], /does not carry it/);
  fs.mkdirSync(path.join(root, skill, "assets"));
  fs.copyFileSync(path.join(repo, KEEN, "assets/atlasscope-header.html"), path.join(root, skill, "assets/atlasscope-header.html"));
  assert.deepEqual(unbranded(root), []);
  fs.mkdirSync(path.join(root, skill, "tests"));
  fs.writeFileSync(path.join(root, skill, "tests/fixture.html"), "<!doctype html><p>a test page</p>");
  assert.deepEqual(unbranded(root), [], "test fixtures are not pages a skill makes");
});

test("a missing frame probe cannot hide the rest of the inspection tools from the sync check", t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "sync-inspect-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const skill = "plugin/skills/deslop";
  for (const name of ["measure", "frame", "phone", "fingerprint"]) {
    const rel = `scripts/${name}.mjs`;
    fs.cpSync(path.join(repo, KEEN, rel), path.join(root, KEEN, rel));
    if (name !== "frame") fs.cpSync(path.join(repo, KEEN, rel), path.join(root, skill, rel));
  }
  fs.writeFileSync(path.join(root, skill, "scripts/inspect.mjs"), "");
  assert.deepEqual(drift(root), [
    `${skill}/scripts/frame.mjs is missing. Run: node scripts/sync-page.mjs ${skill} inspect`,
  ]);
});
