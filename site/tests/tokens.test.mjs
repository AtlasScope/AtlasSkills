// Interior pages share one type scale and one set of corners from app/styles/tokens.css. A hand-typed size or radius
// is how pages drift apart, so interior stylesheets must use the tokens. The Home and Install stage (app/(stage)/,
// app/launch.css) keeps its own tuned geometry and is not checked here. Relative sizes (em, %) and 1-2px marker
// corners are allowed.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = new URL("..", import.meta.url).pathname;
const STAGE = [path.join("app", "(stage)"), path.join("app", "launch.css"), path.join("app", "styles", "tokens.css")];

function cssFiles(dir) {
  return fs.readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap((d) => {
    const rel = path.join(dir, d.name);
    if (STAGE.some((s) => rel.startsWith(s))) return [];
    if (d.isDirectory()) return cssFiles(rel);
    return d.name.endsWith(".css") ? [rel] : [];
  });
}

const RAW_SIZE = /(?:font-size:\s*|\bfont:\s*(?:[\w()-]+\s+)?)(?:clamp\(|\d*\.?\d+(?:rem|px)\b)/g;
const RAW_RADIUS = /border-radius:[^;}]*?\b(?:[3-9]|\d{2,})px/g;

test("interior stylesheets take text sizes and corners from the tokens", () => {
  const found = [];
  for (const rel of [...cssFiles("app"), ...cssFiles("components")]) {
    fs.readFileSync(path.join(root, rel), "utf8").split("\n").forEach((line, i) => {
      for (const m of [...line.matchAll(RAW_SIZE), ...line.matchAll(RAW_RADIUS)]) found.push(`${rel}:${i + 1}  ${m[0]}`);
    });
  }
  assert.deepEqual(found, [], `Use --type-* and --radius-* from tokens.css:\n${found.join("\n")}`);
});
