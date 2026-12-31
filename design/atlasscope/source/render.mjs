// Turns SVG files into PNGs. Usage: node render.mjs <in.svg> <out.png> [width]  (repeatable via a JSON job list on stdin)
// Use the same checkout as export_site.py for sharp.
import { createRequire } from "node:module";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
const beside = dirname(fileURLToPath(new URL("../../../", import.meta.url)));
const override = process.env.ATLASSCOPE_SITE;
const site = override
  ? (existsSync(resolve(override, "website")) ? resolve(override, "website") : resolve(override))
  : ["AtlasScopeMCP", "atlasscope-mcp", "atlasscopemcp"]
    .map((name) => join(beside, name, "website"))
    .find((dir) => existsSync(join(dir, "app")) && existsSync(join(dir, "components")));
if (!site || !existsSync(join(site, "node_modules", "sharp"))) {
  console.error("render.mjs: run npm ci in the website folder and set ATLASSCOPE_SITE to it.");
  process.exit(1);
}
const sharp = createRequire(join(site, "package.json"))("sharp");

const jobs = process.argv[2] === "-" ? JSON.parse(readFileSync(0, "utf8")) : [[process.argv[2], process.argv[3], Number(process.argv[4]) || undefined]];
for (const [src, out, width] of jobs) {
  let img = sharp(readFileSync(src), { density: 300 });
  if (width) img = img.resize({ width });
  await img.png({ compressionLevel: 9 }).toFile(out);
}
