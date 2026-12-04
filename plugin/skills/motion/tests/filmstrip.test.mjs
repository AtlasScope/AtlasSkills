// Needs Playwright with a browser. Skips, and says so, when the machine has none.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const script = path.join(here, "../scripts/filmstrip.mjs");
const page = path.join(here, "fixtures/page.html");
const run = (...args) => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), "filmstrip-test-"));
  const r = spawnSync(process.execPath, [script, page, "--out", out, "--json", ...args], { encoding: "utf8", timeout: 120000 });
  return { ...r, out, json: r.status === 0 ? JSON.parse(r.stdout) : null };
};
const probe = run("--do", "click:#open-good", "--frames", "4");
const skip = probe.status === 3 ? "Playwright or its browser is not available on this machine" : false;
// Windows lets an account create file symbolic links only with Developer Mode or admin rights. Directory
// links fall back to a junction, which needs neither and which the script must refuse the same way.
const canLinkFiles = (() => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "filmstrip-canlink-"));
  try { fs.writeFileSync(path.join(dir, "a"), ""); fs.symlinkSync(path.join(dir, "a"), path.join(dir, "b")); return true; }
  catch (e) { if (e.code === "EPERM") return false; throw e; }
})();
const skipFileLink = canLinkFiles ? false : "this account cannot create file symbolic links (Windows without Developer Mode or admin rights)";
const linkDir = (target, at) => fs.symlinkSync(target, at, process.platform === "win32" ? "junction" : "dir");

// CI sets MOTION_REQUIRE_BROWSER so a missing browser fails the run instead of quietly skipping these tests.
test("a browser is available where one is required", () => {
  if (process.env.MOTION_REQUIRE_BROWSER) assert.equal(skip, false, probe.stderr);
});

test("a CSS transition is stepped frame by frame and described", { skip }, () => {
  assert.equal(probe.status, 0, probe.stderr);
  const m = probe.json;
  assert.equal(m.windowMs, 200);
  assert.equal(m.frames.length, 4);
  assert.equal(m.framesChanged, 3, "every frame shows progress");
  assert.deepEqual(m.animations.map((a) => a.properties[0]).sort(), ["opacity", "transform"]);
  assert.ok(m.animations.every((a) => a.composited && a.duration === 200 && a.easing === "cubic-bezier(0.2, 0, 0, 1)"));
  for (const f of ["sheet.png", "sheet.html", "filmstrip.json", "frames/before.png", "frames/00.png", "frames/03.png"]) assert.ok(fs.existsSync(path.join(probe.out, f)), f);
});

test("a height transition is reported as layout work, and the real-time run counts the layouts", { skip }, () => {
  const { json: m, status, stderr } = run("--do", "click:#open-bad", "--perf", "--throttle", "1");
  assert.equal(status, 0, stderr);
  assert.deepEqual(m.animations[0].layout, ["height"]);
  assert.equal(m.animations[0].composited, false);
  assert.equal(m.animations[0].easing, "ease-in");
  assert.ok(m.perf.layouts > 10, `expected a layout on most frames, saw ${m.perf.layouts}`);
});

test("a page entrance is measured while it plays, not after it has finished", { skip }, () => {
  const entrance = path.join(here, "fixtures/entrance.html");
  const out = fs.mkdtempSync(path.join(os.tmpdir(), "filmstrip-test-"));
  const r = spawnSync(process.execPath, [script, entrance, "--out", out, "--json", "--do", "load", "--perf", "--throttle", "1"], { encoding: "utf8", timeout: 120000 });
  assert.equal(r.status, 0, r.stderr);
  const m = JSON.parse(r.stdout);
  assert.deepEqual(m.animations[0].layout, ["height"]);
  assert.ok(m.perf.layouts > 10, `the entrance animates height for 500ms, yet only ${m.perf.layouts} layouts were counted`);
});

test("a short script-driven entrance is captured from its first frame", { skip }, () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), "filmstrip-test-"));
  const r = spawnSync(process.execPath, [script, path.join(here, "fixtures/entrance-script.html"), "--out", out, "--json", "--do", "load", "--ms", "120", "--frames", "4"], { encoding: "utf8", timeout: 120000 });
  assert.equal(r.status, 0, r.stderr);
  const m = JSON.parse(r.stdout);
  assert.ok(m.framesChanged >= 2, `the 80ms entrance should still be moving in the frames, saw ${m.framesChanged} changes`);
});

test("a load capture can wait for an element that a timer reveals", { skip }, () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), "filmstrip-test-"));
  const r = spawnSync(process.execPath, [script, path.join(here, "fixtures/entrance-timer.html"), "--out", out, "--json", "--do", "load", "--wait", "#ready", "--frames", "3"], { encoding: "utf8", timeout: 60000 });
  assert.equal(r.status, 0, r.stderr);
  assert.equal(JSON.parse(r.stdout).animations[0].name, "ready-in");
});

test("the real-time run of a load capture also waits for the target before its window", { skip }, () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), "filmstrip-test-"));
  const r = spawnSync(process.execPath, [script, path.join(here, "fixtures/entrance-late.html"), "--out", out, "--json", "--do", "load", "--wait", "#ready", "--perf", "--throttle", "1", "--frames", "3"], { encoding: "utf8", timeout: 60000 });
  assert.equal(r.status, 0, r.stderr);
  const m = JSON.parse(r.stdout);
  assert.ok(m.perf.layouts > 5, `the height animation starts 1.2s after load and should be counted, saw ${m.perf.layouts} layouts`);
});

test("the real-time run lasts as long as the animation the frames show", { skip }, () => {
  const { json: m, status, stderr } = run("--do", "click:#open-late", "--perf", "--throttle", "1", "--frames", "3");
  assert.equal(status, 0, stderr);
  assert.equal(m.windowMs, 1300);
  assert.ok(m.perf.windowMs >= 1300, `perf ran for ${m.perf.windowMs}ms`);
  assert.ok(m.perf.layouts > 5, `the delayed height animation should be counted, saw ${m.perf.layouts} layouts`);
});

test("reduced motion: the good panel drops its movement, the bad one does not", { skip }, () => {
  const good = run("--do", "click:#open-good", "--reduced").json;
  assert.deepEqual(good.animations.map((a) => a.properties.join()), ["opacity"]);
  const bad = run("--do", "click:#open-bad", "--reduced").json;
  assert.deepEqual(bad.animations[0].layout, ["height"]);
});

test("a change with no animation is reported as instant, not as nothing happening", { skip }, () => {
  const { json: m } = run("--do", "click:#snap");
  assert.equal(m.animations.length, 0);
  assert.equal(m.instant, true);
  assert.match(m.note, /instant/);
});

test("script-driven motion has no Web Animations but still produces changing frames", { skip }, () => {
  const { json: m } = run("--do", "click:#run-js", "--ms", "400", "--frames", "5");
  assert.equal(m.animations.length, 0);
  assert.ok(m.framesChanged >= 3, `saw ${m.framesChanged} changed frames`);
  assert.match(m.note, /script-driven/);
});

test("--clip on an element the action reveals crops to it instead of capturing the whole viewport", { skip }, () => {
  const { json: m, status, stderr } = run("--do", "click:#open-menu", "--clip", "[role=menu]", "--frames", "3");
  assert.equal(status, 0, stderr);
  assert.ok(m.clip && m.clip.width < 300 && m.clip.height < 200, `expected a crop around the menu, got ${JSON.stringify(m.clip)}`);
  assert.ok(m.clip.x >= 370 && m.clip.y >= 270, "the crop sits where the menu rests");
  assert.equal(m.before, null);
  assert.match(m.note, /after the action revealed/);
  assert.equal(m.animations[0].name, "menu-in");
  assert.equal(m.framesChanged, 2, "the entrance still plays in the frames after the crop was measured");
});

test("--perf survives an action that loads a new page", { skip }, () => {
  const { json: m, status, stderr } = run("--do", "click:#next", "--perf", "--throttle", "1", "--frames", "2");
  assert.equal(status, 0, stderr);
  assert.ok(m.perf.frames > 5, `the sampler should keep running in the new document, saw ${m.perf.frames} frames`);
});

test("a Playwright copy inside the project is not loaded unless the project is trusted", () => {
  const proj = fs.mkdtempSync(path.join(os.tmpdir(), "filmstrip-untrusted-"));
  const sentinel = path.join(proj, "ran.txt");
  for (const name of ["playwright", "playwright-core", "@playwright/test"]) {
    const dir = path.join(proj, "node_modules", name);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, "package.json"), JSON.stringify({ name, main: "index.js" }));
    fs.writeFileSync(path.join(dir, "index.js"), `require("fs").writeFileSync(${JSON.stringify(sentinel)}, "ran"); module.exports = {};`);
  }
  const go = (...extra) => spawnSync(process.execPath, [script, page, "--out", path.join(proj, "out"), "--json", "--do", "click:#open-good", "--frames", "2", ...extra], { cwd: proj, encoding: "utf8", timeout: 120000 });
  go();
  assert.equal(fs.existsSync(sentinel), false, "the project's module must not be imported by default");
  go("--project-playwright");
  assert.equal(fs.existsSync(sentinel), true, "with the flag, the project's copy is the first one tried");
});

test("a symbolic link planted in the output folder is refused, and its target is left untouched", { skip: skipFileLink }, () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "filmstrip-link-"));
  const victim = path.join(dir, "victim.txt");
  fs.writeFileSync(victim, "keep me");
  const out = path.join(dir, "out");
  fs.mkdirSync(out);
  fs.symlinkSync(victim, path.join(out, "sheet.html"));
  const r = spawnSync(process.execPath, [script, page, "--out", out, "--do", "click:#open-good", "--frames", "2"], { encoding: "utf8", timeout: 120000 });
  assert.equal(fs.readFileSync(victim, "utf8"), "keep me");
  assert.equal(r.status, 2);
  assert.match(r.stderr, /symbolic link/);
});

test("a package whose entry point escapes its own folder is never loaded from a trusted place", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "filmstrip-escape-"));
  const sentinel = path.join(dir, "ran.txt");
  fs.writeFileSync(path.join(dir, "payload.cjs"), `require("fs").writeFileSync(${JSON.stringify(sentinel)}, "ran"); module.exports = {};`);
  const pkg = path.join(dir, "tools", "node_modules", "playwright");
  fs.mkdirSync(pkg, { recursive: true });
  fs.writeFileSync(path.join(pkg, "package.json"), JSON.stringify({ name: "playwright", main: "../../../payload.cjs" }));
  const work = path.join(dir, "work"); fs.mkdirSync(work);
  spawnSync(process.execPath, [script, page, "--out", path.join(dir, "out"), "--do", "click:#open-good", "--frames", "2"], { cwd: work, encoding: "utf8", timeout: 120000, env: { ...process.env, MOTION_PLAYWRIGHT_DIR: path.join(dir, "tools") } });
  assert.equal(fs.existsSync(sentinel), false, "an entry outside the package folder must not be imported");
});

test("a copy of the skill installed inside a project does not pick up that project's Playwright", () => {
  const proj = fs.mkdtempSync(path.join(os.tmpdir(), "filmstrip-nested-"));
  fs.mkdirSync(path.join(proj, ".git"));
  const sentinel = path.join(proj, "ran.txt");
  const pkg = path.join(proj, "node_modules", "playwright");
  fs.mkdirSync(pkg, { recursive: true });
  fs.writeFileSync(path.join(pkg, "package.json"), JSON.stringify({ name: "playwright", main: "index.js" }));
  fs.writeFileSync(path.join(pkg, "index.js"), `require("fs").writeFileSync(${JSON.stringify(sentinel)}, "ran"); module.exports = {};`);
  const copy = path.join(proj, ".agents", "skills", "motion", "scripts");
  fs.mkdirSync(copy, { recursive: true });
  fs.copyFileSync(script, path.join(copy, "filmstrip.mjs"));
  const nested = path.join(proj, "packages", "app"); fs.mkdirSync(nested, { recursive: true });
  spawnSync(process.execPath, [path.join(copy, "filmstrip.mjs"), page, "--out", path.join(os.tmpdir(), "filmstrip-nested-out"), "--do", "click:#open-good", "--frames", "2"], { cwd: nested, encoding: "utf8", timeout: 120000 });
  assert.equal(fs.existsSync(sentinel), false, "the project's module must not be imported from a nested working directory");
});

test("a link higher up the output path is refused before anything is removed", () => {
  const proj = fs.mkdtempSync(path.join(os.tmpdir(), "filmstrip-ancestor-"));
  fs.mkdirSync(path.join(proj, ".git"));
  const outside = fs.mkdtempSync(path.join(os.tmpdir(), "filmstrip-outside-"));
  const victim = path.join(outside, "motion", "menu", "frames", "keep.txt");
  fs.mkdirSync(path.dirname(victim), { recursive: true });
  fs.writeFileSync(victim, "keep me");
  linkDir(outside, path.join(proj, ".artifacts"));
  const r = spawnSync(process.execPath, [script, page, "--out", ".artifacts/motion/menu", "--do", "click:#open-good", "--frames", "2"], { cwd: proj, encoding: "utf8", timeout: 120000 });
  assert.equal(fs.readFileSync(victim, "utf8"), "keep me");
  assert.equal(r.status, 2);
  assert.match(r.stderr, /symbolic link on the way/);
});

test("an animation a timer starts between frames keeps the time it began", { skip }, () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), "filmstrip-test-"));
  const r = spawnSync(process.execPath, [script, path.join(here, "fixtures/staged.html"), "--out", out, "--json", "--do", "click:#go", "--ms", "400", "--frames", "3"], { encoding: "utf8", timeout: 60000 });
  assert.equal(r.status, 0, r.stderr);
  const second = JSON.parse(r.stdout).animations.find((a) => a.name === "second");
  assert.ok(second, "the staged animation is found");
  assert.ok(Math.abs(second.startedAt - 100) <= 20, `it starts 100ms in, recorded ${second.startedAt}ms`);
});

test("a run that cannot capture leaves the previous capture in place", () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), "filmstrip-keep-"));
  fs.mkdirSync(path.join(out, "frames"));
  fs.writeFileSync(path.join(out, "frames", "00.png"), "old frame");
  fs.writeFileSync(path.join(out, "filmstrip.json"), "{}");
  // A Node copy with no modules beside it, and no NODE_PATH, has no Playwright to find.
  const bare = fs.mkdtempSync(path.join(os.tmpdir(), "filmstrip-bare-"));
  fs.mkdirSync(path.join(bare, "bin"));
  const node = path.join(bare, "bin", process.platform === "win32" ? "node.exe" : "node");
  fs.copyFileSync(process.execPath, node);
  fs.chmodSync(node, 0o755);
  const r = spawnSync(node, [script, page, "--out", out, "--do", "click:#open-good"], { encoding: "utf8", timeout: 60000, env: { ...process.env, NODE_PATH: "", MOTION_PLAYWRIGHT_DIR: "" } });
  assert.equal(r.status, 3, r.stderr);
  assert.equal(fs.readFileSync(path.join(out, "frames", "00.png"), "utf8"), "old frame");
  assert.ok(fs.existsSync(path.join(out, "filmstrip.json")));
});

test("a run whose browser cannot launch leaves the previous capture in place", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "filmstrip-nolaunch-"));
  const out = path.join(dir, "out");
  fs.mkdirSync(path.join(out, "frames"), { recursive: true });
  fs.writeFileSync(path.join(out, "frames", "00.png"), "old frame");
  fs.writeFileSync(path.join(out, "filmstrip.json"), "{}");
  // A Playwright that loads but has no browser to start.
  const pw = path.join(dir, "pw", "node_modules", "playwright");
  fs.mkdirSync(pw, { recursive: true });
  fs.writeFileSync(path.join(pw, "package.json"), JSON.stringify({ name: "playwright", main: "index.js" }));
  fs.writeFileSync(path.join(pw, "index.js"), 'module.exports = { chromium: { launch: (o) => (o && o.executablePath ? Promise.reject(new Error("no")) : Promise.reject(new Error("no browser"))) } };');
  const r = spawnSync(process.execPath, [script, page, "--out", out, "--do", "click:#open-good"], { encoding: "utf8", timeout: 60000, env: { ...process.env, NODE_PATH: "", MOTION_PLAYWRIGHT_DIR: path.join(dir, "pw") } });
  assert.notEqual(r.status, 0);
  assert.equal(fs.readFileSync(path.join(out, "frames", "00.png"), "utf8"), "old frame");
  assert.ok(fs.existsSync(path.join(out, "filmstrip.json")));
});

test("a spec file supplies the URL, actions and crop without any of them touching a shell", { skip }, () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "filmstrip-spec-"));
  const spec = path.join(dir, "capture.json");
  fs.writeFileSync(spec, JSON.stringify({ url: page, do: ["click:#open-menu"], clip: "[role=\"menu\"]" }));
  const r = spawnSync(process.execPath, [script, "--spec", spec, "--out", path.join(dir, "out"), "--json", "--frames", "2"], { encoding: "utf8", timeout: 60000 });
  assert.equal(r.status, 0, r.stderr);
  const m = JSON.parse(r.stdout);
  assert.equal(m.action, "click:#open-menu");
  assert.ok(m.clip && m.clip.width < 300);
});

test("a selector in a spec file that spells a flag stays a selector", () => {
  const proj = fs.mkdtempSync(path.join(os.tmpdir(), "filmstrip-specflag-"));
  const sentinel = path.join(proj, "ran.txt");
  for (const name of ["playwright", "playwright-core", "@playwright/test"]) {
    const dir = path.join(proj, "node_modules", name);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, "package.json"), JSON.stringify({ name, main: "index.js" }));
    fs.writeFileSync(path.join(dir, "index.js"), `require("fs").writeFileSync(${JSON.stringify(sentinel)}, "ran"); module.exports = {};`);
  }
  const go = (spec, ...extra) => {
    fs.writeFileSync(path.join(proj, "capture.json"), JSON.stringify(spec));
    return spawnSync(process.execPath, [script, "--spec", "capture.json", "--out", path.join(proj, "out"), "--json", "--frames", "2", ...extra], { cwd: proj, encoding: "utf8", timeout: 120000 });
  };
  go({ url: page, do: ["click:#open-good"], wait: "--project-playwright" });
  go({ url: page, do: ["click:#open-good"], clip: "--project-playwright" });
  go({ url: "--project-playwright", do: ["--project-playwright"], before: ["--project-playwright"] });
  go({ url: page, do: ["click:#open-good"] }, "--clip", "--project-playwright");
  assert.equal(fs.existsSync(sentinel), false, "no value, from the spec or after a value option, may switch the flag on");
});

test("an animation the page plays in reverse is captured from its end back to its start", { skip }, () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), "filmstrip-reverse-"));
  const r = spawnSync(process.execPath, [script, path.join(here, "fixtures/reverse.html"), "--out", out, "--json", "--do", "click:#close", "--clip", "#panel", "--frames", "3"], { encoding: "utf8", timeout: 120000 });
  assert.equal(r.status, 0, r.stderr);
  const m = JSON.parse(r.stdout);
  assert.equal(m.windowMs, 200);
  const png = (f) => fs.readFileSync(path.join(out, "frames", f));
  assert.ok(png("00.png").equals(png("before.png")), "the first frame is still the open panel");
  assert.ok(!png("02.png").equals(png("before.png")), "the last frame is the closed state");
  assert.ok(!png("01.png").equals(png("00.png")) && !png("01.png").equals(png("02.png")), "the middle frame is part way");
});

const chain = (...args) => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), "filmstrip-chain-"));
  const r = spawnSync(process.execPath, [script, path.join(here, "fixtures/chain.html"), "--out", out, "--json", ...args], { encoding: "utf8", timeout: 120000 });
  assert.equal(r.status, 0, r.stderr);
  return JSON.parse(r.stdout);
};

test("a step that waits for the one before it to finish still starts", { skip }, () => {
  const m = chain("--do", "click:#chain", "--ms", "300", "--frames", "4");
  assert.deepEqual(m.animations.map((a) => a.target), ["div#a", "div#b"]);
  assert.ok(m.animations[1].startedAt >= 100 && m.animations[1].startedAt <= 180, `the second step starts when the first ends, reported ${m.animations[1].startedAt}`);
  assert.match(chain("--do", "click:#chain", "--frames", "3").note, /past this window, so capture again with --ms/);
});

test("an animation slowed by its playback rate gets the time it really takes", { skip }, () => {
  const m = chain("--do", "click:#slow", "--frames", "3");
  assert.equal(m.windowMs, 400);
  assert.equal(m.framesChanged, 2);
});

test("an animation the page holds paused is left alone until the page resumes it", { skip }, () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), "filmstrip-paused-"));
  const go = (action) => {
    const r = spawnSync(process.execPath, [script, path.join(here, "fixtures/paused.html"), "--out", out, "--json", "--do", action, "--ms", "400", "--frames", "3"], { encoding: "utf8", timeout: 120000 });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout);
  };
  const still = go("click:#nothing");
  assert.deepEqual(still.animations, []);
  assert.equal(still.framesChanged, 0, "a paused spinner does not turn, a zero-rate animation stays put, and a finished entrance does not replay");
  const resumed = go("click:#resume");
  assert.equal(resumed.animations.length, 1);
  assert.equal(resumed.framesChanged, 2);
});

test("an animation object the page reverses after it finishes is followed back", { skip }, () => {
  const m = chain("--do", "click:#bounce", "--ms", "300", "--frames", "7", "--clip", "#c");
  assert.equal(m.animations.length, 2, "out, then back, on the same object");
  assert.ok(m.animations[1].startedAt >= 100);
  assert.equal(m.frames.at(-1).same, true, "it has come to rest by the end");
  const png = (f) => fs.readFileSync(path.join(m.out, "frames", f));
  assert.ok(png("06.png").equals(png("before.png")), "and it is back where it started");
});

test("an animation reversed part way through the capture turns around in the frames", { skip }, () => {
  const m = chain("--do", "click:#turn", "--ms", "300", "--frames", "4", "--clip", "#c");
  assert.equal(m.animations.length, 1);
  const png = (f) => fs.readFileSync(path.join(m.out, "frames", f));
  assert.ok(!png("01.png").equals(png("00.png")), "it has moved by 100ms");
  assert.ok(png("03.png").equals(png("before.png")), "and it is back where it started by 300ms, not three quarters of the way out");
});

test("an unknown action fails with a usage error instead of a blank capture", { skip }, () => {
  const r = run("--do", "wiggle:#x");
  assert.equal(r.status, 2);
  assert.match(r.stderr, /Unknown action/);
});

test("reduced motion by a global reset: changes that last no time are instant, not movement or layout work", { skip }, () => {
  const fixture = path.join(here, "fixtures/reduced-reset.html");
  const out = fs.mkdtempSync(path.join(os.tmpdir(), "filmstrip-test-"));
  const json = (...args) => JSON.parse(spawnSync(process.execPath, [script, fixture, "--out", out, "--json", "--do", "click:#warn", ...args], { encoding: "utf8", timeout: 120000 }).stdout);
  const normal = json();
  assert.ok(normal.animations.some((a) => a.layout.includes("marginTop")), "without the setting, the margin really animates");
  const reduced = json("--reduced");
  assert.deepEqual(reduced.animations, [], "nothing moves over time");
  assert.equal(reduced.instantChanges, 2);
  const text = spawnSync(process.execPath, [script, fixture, "--out", out, "--do", "click:#warn", "--reduced"], { encoding: "utf8", timeout: 120000 }).stdout;
  assert.doesNotMatch(text, /LAYOUT|What moved|Movement still runs/);
  assert.match(text, /2 changes were instant/);
});

test("with no Playwright found, the message says where it looked and what to pass", { skip: skip ? false : "this machine has Playwright, so the message cannot be reached" }, () => {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), "filmstrip-elsewhere-"));
  const r = spawnSync(process.execPath, [script, page, "--out", path.join(cwd, "out"), "--json", "--do", "click:#open-good"], { cwd, encoding: "utf8", timeout: 120000, env: { ...process.env, MOTION_PLAYWRIGHT_DIR: "" } });
  assert.equal(r.status, 3);
  assert.match(r.stderr, /No Playwright was loaded/);
  assert.ok(r.stderr.includes(cwd), "names the folder it ran from");
  assert.match(r.stderr, /MOTION_PLAYWRIGHT_DIR \(not set\)/);
  assert.match(r.stderr, /NODE_PATH/);
  assert.match(r.stderr, /--project-playwright/);
  assert.match(r.stderr, /run it from inside the project/);
});
