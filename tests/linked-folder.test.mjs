// Agents often reach the plugin through a linked folder. A script there must do what it does at its real path: one
// that decides it was imported prints nothing and exits 0, which reads as a pass.
import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const SKILLS = fs.realpathSync(fileURLToPath(new URL("../plugin/skills/", import.meta.url)));
const scripts = fs.readdirSync(SKILLS).flatMap((skill) => {
  const dir = path.join(SKILLS, skill, "scripts");
  return fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith(".mjs")).map((f) => path.join(skill, "scripts", f)) : [];
}).filter((f) => /^(?:if|const invoked =).*process\.argv\[1\]/m.test(fs.readFileSync(path.join(SKILLS, f), "utf8")));

test("every script answers through a linked folder as it does at its real path", (t) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "linked-folder-"));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  const link = path.join(tmp, "skills"), cwd = path.join(tmp, "project");
  fs.symlinkSync(SKILLS, link, "junction");
  fs.mkdirSync(cwd);
  const run = (root, f) => {
    const r = spawnSync(process.execPath, [path.join(root, f), "--help"], { cwd, encoding: "utf8", timeout: 20000 });
    return { code: r.status, said: (r.stdout + r.stderr).replaceAll(link, "").replaceAll(SKILLS, "") };
  };
  assert.ok(scripts.length > 40, `found only ${scripts.length} scripts`);
  // importing one from a program read from stdin (argv[1] is "-") runs nothing and does not throw
  for (const f of ["database/scripts/bridge.mjs", "engineer/scripts/structure.mjs", "write/scripts/compare.mjs"]) {
    const r = spawnSync(process.execPath, ["--input-type=module", "-"], { cwd, encoding: "utf8", input: `await import(${JSON.stringify(pathToFileURL(path.join(SKILLS, f)).href)});` });
    assert.deepEqual([r.status, r.stdout, r.stderr], [0, "", ""], f);
  }
  for (const f of scripts) {
    const real = run(SKILLS, f);
    assert.ok(real.said.trim(), `${f} says nothing at its real path`);
    assert.deepEqual(run(link, f), real, f);
  }
});
