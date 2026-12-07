#!/usr/bin/env node
// Builds the review board from picks.json and the reviewers' findings-<lens>.json files.
//
// Run it from the project's root folder, from where it is installed. Do not copy it into the run folder:
// reviewers write there, and a script that is run must not be one they could have changed.
//   node <skill>/scripts/build.mjs <run folder> [--no-shrink]
// Reads   picks.json, findings-*.json and shots/*.png in the run folder; template.html and
//         atlasscope-header.html from the skill's assets folder
// Writes  site/index.html and site/shots/NN.jpg in the run folder, numbered in picks order (worst first)
//
// picks.json:
// {
//   "title": "The worst 20",               board heading; say the number really on the board
//   "asked": 20,                           the number the user typed. More picks than this is an error;
//                                          fewer is shown on the board as "N of 20 asked for"
//   "brand": "Product name",               shown under the heading
//   "sees": "What a player sees",          optional label above each description; default "What a user sees"
//   "key": "worst-2026-12-05",             browser storage key; change it per run so old choices do not carry over
//   "sub": "One line under the heading.",
//   "date": "5 Dec 2026",
//   "note": "What the reviewers could not see or did not check.",
//   "areas": {"a": "Front door and menu"}, default area name per lens letter
//   "picks": ["a1", {"id": "a4", "area": "Log review", "pos": "bottom", "edit": {"what": "..."}}]
// }
// A pick id is the lens letter plus the 1-based position in that lens's findings file. "edit" overrides any
// field of the finding (use it to cut a claim you could not stand behind). "pos" is which end of a tall
// picture is kept: "top" (default) or "bottom".
//
// Every pick gets the buttons that fit it, set by "decide":
//   "fix"      (default) one obvious fix:      Fix it / Keep as is / Later.  "go": "Add it" renames the first button.
//   "wording"  unexplained or filler words:    Rewrite it / Remove it / Keep as is / Later
//   "options"  more than one way to go:        one button per entry of "options", then Later. An entry is a
//              label, or [label, tone] with tone "go", "keep" or "remove". Keep labels under about 30 letters.
//   "sides"    the page disagrees with itself: A is right / B is right / Hide both until checked / Later.
//              Needs "sides": {"a": {"name", "quote", "source", "shot"}, "b": {...}, "why": ""}. "name" says
//              where that side lives, "quote" is the page's exact words, "shot" a capture in shots/ that shows
//              them, "source" where the words or number come from (computed from what, or hand-written, and
//              when last changed), "why" why they differ if the code shows it. Never say which side is right.
//              Optional "pick" on a side renames its button ("A: count every difficulty").
// "sides" may also sit on a "fix" or "options" pick: the two sides are shown as evidence and the buttons stay
// that pick's own. Use it when tracing shows both sides are true and the real choice is something else.
//
// Pictures are cut to 2200 pixels tall and 1000 wide and saved as JPEG through the project's Playwright, the
// same one shot.mjs uses, found from the folder the command is run in. Without it, or with --no-shrink, they
// are copied as they are and the build says so.
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const TONES = new Set(["go", "keep", "remove"]);
const LATER = ["later", "Later", "later"];

/** The buttons one pick gets: a list of [code, label, tone]. */
export function choices(pick) {
  const mode = pick.decide || "fix";
  if (mode === "fix") return [["fix", pick.go || "Fix it", "go"], ["keep", "Keep as is", "keep"], LATER];
  if (mode === "wording") return [["rewrite", "Rewrite it", "go"], ["remove", "Remove it", "remove"], ["keep", "Keep as is", "keep"], LATER];
  if (mode === "sides") {
    const sd = pick.sides;
    if (!sd?.a || !sd?.b) throw new Error(`${pick.id}: a "sides" pick needs "sides" with both "a" and "b"`);
    return [["a", sd.a.pick || "A is right", "go"], ["b", sd.b.pick || "B is right", "go"], ["hide", "Hide both until checked", "remove"], LATER];
  }
  if (mode !== "options") throw new Error(`${pick.id}: unknown "decide" value ${JSON.stringify(mode)}`);
  if (!Array.isArray(pick.options) || !pick.options.length) throw new Error(`${pick.id}: an "options" pick needs a list of options`);
  return pick.options.map((o, i) => {
    const [label, tone] = typeof o === "string" ? [o, "go"] : o;
    if (!TONES.has(tone)) throw new Error(`${pick.id}: option tone must be go, keep or remove, not ${JSON.stringify(tone)}`);
    return [`o${i + 1}`, label, tone];
  }).concat([LATER]);
}

/**
 * Turn picks and findings into the board's data and the list of pictures it needs.
 * findings is { lensLetter: [finding, ...] }. Returns { data, pictures: [{ src, dest, tall, pos }] }.
 */
export function assemble(P, findings) {
  for (const k of ["title", "brand", "key", "sub", "date", "note"]) if (typeof P[k] !== "string") throw new Error(`picks.json: "${k}" is missing`);
  if (!Array.isArray(P.picks)) throw new Error('picks.json: "picks" must be a list');
  if (!P.picks.length) throw new Error("picks.json: no picks. When no finding survives there is no board to build: tell the user in chat what was reviewed, what was dropped and why.");
  const asked = P.asked === undefined ? null : Number(P.asked);
  if (asked !== null && (!Number.isInteger(asked) || asked < 1)) throw new Error('picks.json: "asked" must be a whole number of 1 or more');
  if (asked !== null && P.picks.length > asked) throw new Error(`picks.json: ${P.picks.length} picks, but the user asked for ${asked}. Cut the list to the worst ${asked}.`);

  const items = [], pictures = [], seen = new Set();
  P.picks.forEach((raw, i) => {
    const n = i + 1;
    const pick = typeof raw === "string" ? { id: raw } : raw;
    const m = /^([a-z]+)(\d+)$/i.exec(pick.id || "");
    if (!m) throw new Error(`pick ${n}: id ${JSON.stringify(pick.id)} must be a lens letter and a number, such as "a3"`);
    if (seen.has(pick.id)) throw new Error(`picked twice: ${pick.id}`);
    seen.add(pick.id);
    const lens = m[1].toLowerCase(), idx = m[2];
    if (!findings[lens]) throw new Error(`${pick.id}: there is no findings-${lens}.json`);
    const found = findings[lens][Number(idx) - 1];
    if (!found) throw new Error(`${pick.id}: findings-${lens}.json has only ${findings[lens].length} findings`);
    const f = { ...found, ...(pick.edit || {}) };
    for (const k of ["title", "url", "viewport", "kind", "what", "why", "fix", "shot"]) if (!f[k]) throw new Error(`${pick.id}: the finding has no "${k}"`);
    const area = pick.area || P.areas?.[lens];
    if (!area) throw new Error(`${pick.id}: no area. Give "areas" a name for lens ${lens}, or the pick its own "area"`);
    const num = String(n).padStart(2, "0");
    const pos = pick.pos === "bottom" ? "bottom" : "top";
    const item = {
      id: n, title: f.title, area, url: String(f.url).split("?")[0].slice(0, 48),
      viewport: String(f.viewport).split(/\s+/)[0].replace(/^./, (c) => c.toUpperCase()),
      severity: Math.min(5, Math.max(3, Number(f.severity) || 3)), kind: f.kind, what: f.what, why: f.why, fix: f.fix,
      shot: `shots/${num}`, pos, mode: pick.decide || "fix", choices: choices(pick),
    };
    pictures.push({ src: f.shot, dest: item.shot, tall: 2200, pos, owner: item, key: "shot" });
    if (pick.sides) {
      const sd = pick.sides;
      item.sides = ["a", "b"].map((t) => {
        const s = sd[t];
        if (!s) throw new Error(`${pick.id}: "sides" needs both "a" and "b"`);
        for (const k of ["name", "quote", "source"]) if (!s[k]) throw new Error(`${pick.id}: side ${t} has no "${k}"`);
        const side = { tag: t.toUpperCase(), name: s.name, quote: s.quote, source: s.source, shot: "" };
        if (s.shot) pictures.push({ src: s.shot, dest: `shots/${num}${t}`, tall: 1400, pos: "top", owner: side, key: "shot" });
        return side;
      });
      item.differ = sd.why || "";
    }
    items.push(item);
  });

  const count = (fn) => items.filter(fn).length;
  const figures = [[items.length, asked && items.length < asked ? `of ${asked} asked for` : "items"], [count((i) => i.severity === 5), "embarrassing"],
    [count((i) => i.mode === "fix" || i.mode === "wording"), "plain fixes"], [count((i) => i.mode === "sides"), "disagreements to rule on"],
    [count((i) => i.mode === "options"), "with options"], [count((i) => i.viewport === "Phone"), "seen on phone"]];
  const data = { sees: P.sees || "", title: P.title, brand: P.brand, key: P.key, sub: P.sub, date: P.date, note: P.note, asked, figures, items };
  return { data, pictures };
}

/** Width and height of a PNG, read from its header. */
export function pngSize(file) {
  const b = Buffer.alloc(24);
  const fd = fs.openSync(file, "r");
  try { fs.readSync(fd, b, 0, 24, 0); } finally { fs.closeSync(fd); }
  if (b.toString("latin1", 1, 4) !== "PNG") return null;
  return { width: b.readUInt32BE(16), height: b.readUInt32BE(20) };
}

async function playwright() {
  // Look beside this file first, then in the folder the command was run from (the project root).
  const fromCwd = createRequire(path.join(process.cwd(), "x.js"));
  for (const name of ["@playwright/test", "playwright", "playwright-core"]) {
    try { const m = await import(name); if (m.chromium) return m.chromium; } catch { /* try the next place */ }
    try { const m = await import(pathToFileURL(fromCwd.resolve(name)).href); const c = m.chromium || m.default?.chromium; if (c) return c; } catch { /* try the next name */ }
  }
  return null;
}

/** The AtlasScope header every AtlasSkills page carries, with this skill's name in it. */
// The page's two parts come from the skill's own assets folder. A copy beside this script, or in the run
// folder, is used only when the script has been copied away from its skill.
const asset = (name, run) => [path.join(HERE, "..", "assets", name), path.join(HERE, name), path.join(run, name)].find((p) => fs.existsSync(p));

export function header(dir) {
  const file = asset("atlasscope-header.html", dir);
  if (!file) throw new Error("atlasscope-header.html is missing from the skill's assets folder.");
  return fs.readFileSync(file, "utf8").replace(/^\s*<!--[\s\S]*?-->\s*/, "").replaceAll("{{TOOL}}", "Worst");
}

/** Build the board in <run>/site. Returns { items, shrunk, bytes }. */
export async function build(run = HERE, { shrink = true } = {}) {
  const read = (name) => JSON.parse(fs.readFileSync(path.join(run, name), "utf8"));
  const P = read("picks.json");
  const findings = {};
  for (const f of fs.readdirSync(run)) {
    const m = /^findings-(.+)\.json$/.exec(f);
    if (m) findings[m[1]] = read(f);
  }
  const { data, pictures } = assemble(P, findings);
  for (const p of pictures) if (!fs.existsSync(path.join(run, "shots", p.src))) throw new Error(`shots/${p.src} is missing (needed by item ${p.dest.slice(6)})`);
  const templateFile = asset("template.html", run);
  if (!templateFile) throw new Error("template.html is missing from the skill's assets folder.");

  const out = path.join(run, "site", "shots");
  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(out, { recursive: true });

  const chromium = shrink ? await playwright() : null;
  // Playwright without a downloaded browser cannot launch: keep the pictures as they are instead of failing.
  const browser = chromium ? await chromium.launch().catch(() => null) : null;
  try {
    const page = browser ? await browser.newPage() : null;
    for (const p of pictures) {
      const src = path.join(run, "shots", p.src);
      const size = page ? pngSize(src) : null;
      if (!size) {   // no browser, or not a PNG: keep the capture as it is
        const name = p.dest + path.extname(p.src).toLowerCase();
        fs.copyFileSync(src, path.join(run, "site", name));
        p.owner[p.key] = name;
        continue;
      }
      const scale = Math.min(1, 1000 / size.width);
      const width = Math.round(size.width * scale), full = Math.round(size.height * scale), height = Math.min(full, p.tall);
      const top = p.pos === "bottom" ? full - height : 0;
      await page.setViewportSize({ width, height });
      await page.setContent(`<body style="margin:0;overflow:hidden;background:#fff"><img id="i" style="display:block;width:${width}px;height:${full}px;margin-top:-${top}px" src="data:image/png;base64,${fs.readFileSync(src).toString("base64")}">`);
      await page.waitForFunction(() => document.getElementById("i").complete);
      await page.screenshot({ path: path.join(run, "site", `${p.dest}.jpg`), type: "jpeg", quality: 74 });
      p.owner[p.key] = `${p.dest}.jpg`;
    }
  } finally { if (browser) await browser.close(); }

  const html = fs.readFileSync(templateFile, "utf8")
    .replace("<!-- atlasscope-header.html -->", () => header(run))
    .replace("/*DATA*/", () => JSON.stringify(data).replace(/</g, "\\u003c"));
  fs.writeFileSync(path.join(run, "site", "index.html"), html);
  const bytes = fs.readdirSync(out).reduce((n, f) => n + fs.statSync(path.join(out, f)).size, 0);
  return { items: data.items, asked: data.asked, shrunk: !!browser, bytes };
}

if (process.argv[1] && import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href) {
  try {
    const where = process.argv.slice(2).find((a) => !a.startsWith("--"));
    const r = await build(where ? path.resolve(where) : HERE, { shrink: !process.argv.includes("--no-shrink") });
    const tally = (key) => JSON.stringify(r.items.reduce((o, i) => ({ ...o, [i[key]]: (o[i[key]] || 0) + 1 }), {}));
    console.log(`${r.items.length} items${r.asked ? ` of ${r.asked} asked for` : ""}. Kinds ${tally("kind")}. Decisions ${tally("mode")}. Picture bytes ${r.bytes}.`);
    if (!r.shrunk) console.log("Pictures were copied at full size: Playwright or its browser was not found, or --no-shrink was given. Say so on the board.");
  } catch (error) { console.error(error.message); process.exit(1); }
}
