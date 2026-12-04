// Start here: four starting points with unique anchors, each naming a real, listed entry.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { STARTS, RETIRED_STARTS } from "../lib/starts.ts";

const data = JSON.parse(fs.readFileSync(new URL("../content/generated.json", import.meta.url), "utf8"));
const byId = new Map(data.prompts.map((p) => [p.id, p]));

test("four starting points with unique anchors and picks", () => {
  assert.equal(STARTS.length, 4);
  const anchors = [...STARTS.map((s) => s.slug), ...RETIRED_STARTS];
  assert.equal(new Set(anchors).size, anchors.length);
  assert.equal(new Set(STARTS.map((s) => s.pick)).size, STARTS.length);
});

test("every pick is a real, listed entry with a family", () => {
  for (const s of STARTS) {
    const p = byId.get(s.pick);
    assert.ok(p, `${s.slug}: no entry ${s.pick}`);
    assert.ok(!p.replacedBy, `${s.slug}: ${s.pick} was replaced by ${p.replacedBy}`);
    assert.ok(p.family, `${s.slug}: ${s.pick} has no family`);
    for (const k of ["job", "useWhen"]) assert.ok(s[k]?.trim(), `${s.slug}: empty ${k}`);
  }
});
