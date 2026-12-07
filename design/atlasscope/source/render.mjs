// Turns SVG files into PNGs. Usage: node render.mjs <in.svg> <out.png> [width]  (repeatable via a JSON job list on stdin)
// sharp comes from the installed packages of the website checkout (AtlasScope/AtlasScopeSite), the same one
// export_site.py writes into: a folder named AtlasScopeSite or atlasscope-site beside this repository, or ATLASSCOPE_SITE.
import { createRequire } from "node:module";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
const beside = dirname(fileURLToPath(new URL("../../../", import.meta.url)));
const site = [process.env.ATLASSCOPE_SITE && resolve(process.env.ATLASSCOPE_SITE), join(beside, "AtlasScopeSite"), join(beside, "atlasscope-site")]
  .find((dir) => dir && existsSync(join(dir, "node_modules", "sharp")));
if (!site) {
  console.error("render.mjs: sharp not found. Run npm ci in a checkout of AtlasScope/AtlasScopeSite beside this repository, or set ATLASSCOPE_SITE to it.");
  process.exit(1);
}
const sharp = createRequire(join(site, "package.json"))("sharp");

const jobs = process.argv[2] === "-" ? JSON.parse(readFileSync(0, "utf8")) : [[process.argv[2], process.argv[3], Number(process.argv[4]) || undefined]];
for (const [src, out, width] of jobs) {
  let img = sharp(readFileSync(src), { density: 300 });
  if (width) img = img.resize({ width });
  await img.png({ compressionLevel: 9 }).toFile(out);
}
