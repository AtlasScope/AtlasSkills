// One plugin, its commands in groups. The skills page, the install page and the redirects from the old kit and
// skill addresses all read the same lists (scripts/catalog.mjs, through content/generated.json); keep them true.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readdirSync } from "node:fs";
import { FORMER_KITS, FORMER_SKILLS } from "../scripts/catalog.mjs";

const { plugin, groups, skills, prompts, areas, redirects, counts } = createRequire(import.meta.url)("../content/generated.json");
const shipped = readdirSync(new URL("../../plugin/skills/", import.meta.url), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort();

test("every skill the plugin ships is listed once, in one group", () => {
  assert.deepEqual(skills.map((s) => s.name).sort(), shipped);
  assert.deepEqual(groups.flatMap((g) => g.skills).sort(), shipped);
  for (const s of skills) assert.ok(groups.find((g) => g.id === s.group)?.skills.includes(s.name), `${s.name} is not in its group`);
  for (const g of groups) assert.ok(g.title.trim() && g.line.trim(), `${g.id} has no title or line`);
  assert.equal(counts.skills, shipped.length);
  assert.ok(plugin.name && /^\d+\.\d+\.\d+$/.test(plugin.version));
});

test("nothing in the content names a kit or an outside author", () => {
  const data = createRequire(import.meta.url)("../content/generated.json");
  assert.equal(data.kits, undefined);
  for (const s of skills) { assert.equal(s.kit, undefined, s.name); assert.equal(s.credit, undefined, s.name); }
});

// Where a redirect lands, without the #fragment or the .md twin's ending.
const live = new Set(["/install", "/skills", "/prompts", ...skills.map((s) => `/skills/${s.name}`), ...prompts.map((p) => `/prompts/${p.slug}`), ...areas.map((a) => `/prompts/${a.slug}`)]);
const page = (to) => to.replace(/#.*$/, "").replace(/\.md$/, "");

test("every redirect leaves an address that is gone for a page that exists", () => {
  const from = new Set();
  for (const r of redirects) {
    assert.ok(!from.has(r.from), `${r.from} redirects twice`);
    from.add(r.from);
    assert.ok(!live.has(page(r.from)), `${r.from} is a live page`);
    assert.ok(live.has(page(r.to)), `${r.from} goes to ${r.to}, which is not a page`);
    const hash = r.to.split("#")[1];
    if (hash && page(r.to) === "/skills") assert.ok(groups.some((g) => g.id === hash), `${r.to} is not a group`);
  }
});

test("each former kit and skill address redirects, with its Markdown twin", () => {
  const to = new Map(redirects.map((r) => [r.from, r.to]));
  assert.equal(to.get("/kits"), "/skills");
  for (const [kit, group] of Object.entries(FORMER_KITS)) {
    assert.equal(to.get(`/kits/${kit}`), `/skills#${group}`);
    assert.ok(to.has(`/kits/${kit}.md`), `${kit}.md`);
  }
  for (const [old, now] of Object.entries(FORMER_SKILLS)) {
    assert.equal(to.get(`/skills/${old}`), now.startsWith("/") ? now : `/skills/${now}`, old);
    assert.ok(to.has(`/skills/${old}.md`), `${old}.md`);
  }
  for (const [old, now] of [["diagnose", "experience"], ["rethink", "experience"], ["verify", "experience"], ["walkthrough", "experience"], ["fix-writing", "write"]]) assert.equal(to.get(`/skills/${old}`), `/skills/${now}`);
  for (const old of ["design-setup", "engineering-setup"]) assert.equal(to.get(`/skills/${old}`), "/install");
});
