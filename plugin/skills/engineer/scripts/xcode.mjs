#!/usr/bin/env node
// What an Xcode project says about itself, and what an xcodebuild run said, read without building anything.
//
//   node xcode.mjs targets [--root <repo>] [--json]
//       Every .xcodeproj in the checkout (tracked, or present on disk when Git ignores a generated one): each
//       target's type, module name, the Swift files it compiles, the targets and package products it depends
//       on, its test host; and each shared scheme's build and test targets and test plans. Reads project.pbxproj
//       and xcshareddata/xcschemes only. Schemes Xcode makes on the fly for package products, and schemes kept
//       per user (xcuserdata), are not shared files: `xcodebuild -list -json` prints every scheme.
//   node xcode.mjs result <build.log | run.xcresult>... [--json]
//       What a build or test run ended in: built, build failed, tests failed, passed, or could not start; the
//       first real error with file:line and the few after it; failed tests with file:line and message; failures
//       that come from how it was run (signing off, no simulator, packages not resolved) kept apart from failures
//       in the code. A log is read as text (pipe xcodebuild's output to a file, `2>&1`); an .xcresult bundle is
//       read through `xcrun xcresulttool`, which must be installed.
//
// Target membership: files listed in a target's Sources phase, and every Swift file under a folder the target
// synchronizes (Xcode 16 and later), with that folder's membership exceptions applied. Not read: build rules,
// `#if` conditions, files added by scripts, and which configuration builds what. Exit 0 when the reading worked
// (for `result`, also when the run it reads failed), 2 when it could not read.
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const P = path.posix;
const SKIP_DIRS = new Set([".git", "node_modules", ".build", "DerivedData", "Pods", "Carthage", ".swiftpm", "build"]);

// ------------------------------------------------------------------------------------------ project.pbxproj

/** An old-style (OpenStep) property list, as project.pbxproj is written: { k = v; }, ( a, b ), "strings" and bare words. */
export function parsePlist(text) {
  let i = 0;
  const n = text.length;
  const skip = () => {
    for (;;) {
      while (i < n && /\s/.test(text[i])) i++;
      if (text.startsWith("//", i)) { while (i < n && text[i] !== "\n") i++; continue; }
      if (text.startsWith("/*", i)) { const j = text.indexOf("*/", i + 2); i = j < 0 ? n : j + 2; continue; }
      return;
    }
  };
  const fail = (what) => { throw new Error(`project.pbxproj: ${what} at character ${i}`); };
  const value = () => {
    skip();
    const c = text[i];
    if (c === "{") {
      i++;
      const o = {};
      for (;;) {
        skip();
        if (text[i] === "}") { i++; return o; }
        const k = value();
        skip();
        if (text[i] !== "=") fail("expected =");
        i++;
        o[k] = value();
        skip();
        if (text[i] === ";") i++;
      }
    }
    if (c === "(") {
      i++;
      const a = [];
      for (;;) {
        skip();
        if (text[i] === ")") { i++; return a; }
        a.push(value());
        skip();
        if (text[i] === ",") i++;
      }
    }
    if (c === '"') {
      let j = i + 1, s = "";
      while (j < n && text[j] !== '"') {
        if (text[j] === "\\") { const e = text[j + 1]; s += e === "n" ? "\n" : e === "t" ? "\t" : e; j += 2; } else s += text[j++];
      }
      i = j + 1;
      return s;
    }
    const m = /^[^\s{}()=;,"]+/.exec(text.slice(i, i + 4096));
    if (!m) fail("unexpected character");
    i += m[0].length;
    return m[0];
  };
  return value();
}

const moduleName = (s) => s.replace(/[^A-Za-z0-9_]/g, "_").replace(/^(\d)/, "_$1");

/**
 * Targets of one project. projFile: repository path of the .pbxproj; text: its contents; files: repository paths
 * that exist (for synchronized folders). Paths in the result are repository paths.
 */
export function readProject(projFile, text, files = []) {
  const root = parsePlist(text), O = root.objects || {};
  const projDir = P.dirname(P.dirname(projFile)) === "." ? "" : P.dirname(P.dirname(projFile));
  const project = O[root.rootObject] || {};
  const base = project.projectDirPath ? P.join(projDir, project.projectDirPath) : projDir;
  // where each file reference and group sits
  const where = new Map();
  const place = (id, parent) => {
    const o = O[id];
    if (!o) return;
    let p = parent;
    if (o.sourceTree === "SOURCE_ROOT") p = o.path ? P.join(base, o.path) : base;
    else if (o.sourceTree === "<group>" || o.sourceTree === undefined) p = o.path ? P.join(parent, o.path) : parent;
    else if (o.sourceTree === "<absolute>") p = null;
    else p = null; // BUILT_PRODUCTS_DIR, SDKROOT, DEVELOPER_DIR: not in the repository
    where.set(id, p === null ? null : P.normalize(p || ".").replace(/^\.$/, ""));
    for (const c of o.children || []) place(c, p === null ? null : p);
  };
  if (project.mainGroup) place(project.mainGroup, base);
  const settingsOf = (t) => {
    const list = O[t.buildConfigurationList];
    const cfgs = (list?.buildConfigurations || []).map((id) => O[id]).filter(Boolean);
    return (cfgs.find((c) => c.name === "Debug") || cfgs[0])?.buildSettings || {};
  };
  const targets = [];
  const byId = new Map();
  for (const [id, t] of Object.entries(O)) {
    if (t.isa !== "PBXNativeTarget" && t.isa !== "PBXAggregateTarget" && t.isa !== "PBXLegacyTarget") continue;
    const s = settingsOf(t);
    const named = (v) => (!v || /\$\(?TARGET_NAME\)?/.test(v) ? t.name : v.replace(/\$\(?TARGET_NAME\)?/g, t.name));
    const target = {
      name: t.name,
      type: (t.productType || t.isa).replace("com.apple.product-type.", ""),
      module: moduleName(named(s.PRODUCT_MODULE_NAME) !== t.name ? named(s.PRODUCT_MODULE_NAME) : named(s.PRODUCT_NAME)),
      files: [],
      folders: [],
      dependsOn: [],
      packageProducts: (t.packageProductDependencies || []).map((d) => O[d]?.productName).filter(Boolean),
      testHost: null,
      project: projFile,
    };
    const host = s.TEST_TARGET_NAME || (s.TEST_HOST && /\/([^/]+)\.app\//.exec(s.TEST_HOST)?.[1]?.replace(/\$\(?TARGET_NAME\)?/, t.name));
    if (host) target.testHost = host;
    for (const ph of t.buildPhases || []) {
      const phase = O[ph];
      if (phase?.isa !== "PBXSourcesBuildPhase") continue;
      for (const bf of phase.files || []) {
        const ref = O[bf]?.fileRef;
        const p = ref && where.get(ref);
        if (p) target.files.push(p);
      }
    }
    for (const g of t.fileSystemSynchronizedGroups || []) {
      const p = where.get(g);
      if (p == null) continue;
      target.folders.push(p);
    }
    byId.set(id, target);
    targets.push(target);
  }
  for (const [id, t] of Object.entries(O)) {
    if (!byId.has(id)) continue;
    for (const d of t.dependencies || []) { const to = O[O[d]?.target]?.name || O[d]?.name; if (to) byId.get(id).dependsOn.push(to); }
  }
  // synchronized folders: every file under the folder belongs to the targets that list it, except the membership
  // exceptions; an exception set for a target that does not list the folder adds those files to it instead
  for (const [gid, g] of Object.entries(O)) {
    if (g.isa !== "PBXFileSystemSynchronizedRootGroup") continue;
    const folder = where.get(gid);
    if (folder == null) continue;
    const under = files.filter((f) => f.startsWith(folder ? `${folder}/` : ""));
    const owners = targets.filter((t) => t.folders.includes(folder));
    const toggled = new Map();
    for (const ex of g.exceptions || []) {
      const e = O[ex];
      if (e?.isa !== "PBXFileSystemSynchronizedBuildFileExceptionSet") continue;
      const t = byId.get(e.target);
      if (t) toggled.set(t, new Set((e.membershipExceptions || []).map((x) => P.join(folder, x))));
    }
    for (const t of owners) { const out = toggled.get(t) || new Set(); t.files.push(...under.filter((f) => !out.has(f) && ![...out].some((x) => f.startsWith(`${x}/`)))); }
    for (const [t, add] of toggled) if (!owners.includes(t)) t.files.push(...under.filter((f) => add.has(f)));
  }
  for (const t of targets) t.files = [...new Set(t.files)].sort();
  return { project: projFile, targets };
}

/** Shared schemes of a project: what each builds and tests, and its test plans. */
export function readScheme(name, xml) {
  const names = (section) => {
    const m = new RegExp(`<${section}[\\s>][\\s\\S]*?</${section}>`).exec(xml);
    return m ? [...m[0].matchAll(/BlueprintName\s*=\s*"([^"]+)"/g)].map((x) => x[1]) : [];
  };
  const testPlans = [...xml.matchAll(/<TestPlanReference[^>]*reference\s*=\s*"container:([^"]+)"/g)].map((x) => x[1]);
  return { name, builds: [...new Set(names("BuildAction"))], tests: [...new Set(names("Testables"))], testPlans };
}

function listOnDisk(root) {
  const out = [];
  const walk = (dir, depth) => {
    let ents;
    try { ents = fs.readdirSync(path.join(root, dir), { withFileTypes: true }); } catch { return; }
    for (const e of ents) {
      const rel = dir ? `${dir}/${e.name}` : e.name;
      if (e.isDirectory()) {
        if (SKIP_DIRS.has(e.name)) continue;
        if (e.name.endsWith(".xcodeproj")) out.push(rel);
        else if (depth < 4 && !e.name.endsWith(".xcworkspace") && !e.name.startsWith(".")) walk(rel, depth + 1);
      }
    }
  };
  walk("", 0);
  return out;
}

/**
 * Every Xcode project of a checkout. root: the repository folder; files: its tracked files. A project Git ignores
 * (generated from project.yml or Project.swift) is read from disk and marked untracked.
 */
export function xcodeProjects(root, files) {
  const tracked = new Set(files.filter((f) => /\.xcodeproj\/project\.pbxproj$/.test(f)).map((f) => P.dirname(f)));
  const all = new Set([...tracked, ...listOnDisk(root)]);
  const projects = [];
  for (const proj of [...all].sort()) {
    const pbx = `${proj}/project.pbxproj`;
    let text;
    try { text = fs.readFileSync(path.join(root, pbx), "utf8"); } catch { continue; }
    let read;
    try { read = readProject(pbx, text, files); } catch (e) { projects.push({ project: pbx, error: e.message, targets: [], schemes: [] }); continue; }
    read.tracked = tracked.has(proj);
    read.schemes = [];
    for (const dir of [`${proj}/xcshareddata/xcschemes`]) {
      let ents = [];
      try { ents = fs.readdirSync(path.join(root, dir)).filter((x) => x.endsWith(".xcscheme")); } catch { /* none shared */ }
      for (const x of ents.sort()) read.schemes.push(readScheme(x.replace(/\.xcscheme$/, ""), fs.readFileSync(path.join(root, dir, x), "utf8")));
    }
    projects.push(read);
  }
  return projects;
}

/** file -> the module names of the Xcode targets that compile it (Swift files only). */
export function xcodeModules(projects) {
  const map = new Map();
  for (const p of projects) for (const t of p.targets) for (const f of t.files) {
    if (!/\.swift$/.test(f)) continue;
    if (!map.has(f)) map.set(f, []);
    if (!map.get(f).includes(t.module)) map.get(f).push(t.module);
  }
  return map;
}

// -------------------------------------------------------------------------------------- build and test output

const ANSI = /\x1b\[[0-9;?]*[ -/]*[@-~]/g;
// Failures that come from how the command was run, not from the code: [pattern, what it means]
const SETUP = [
  [/requires a development team|No profiles? for '|No signing certificate|Provisioning profile .* doesn't|Signing for "[^"]+" requires|code ?sign(ing)? .*(failed|error)|errSecInternalComponent/i, "signing: the machine's certificates and the developer account, not the code"],
  [/Unable to find a (destination|device) matching|Ineligible destinations|no simulator runtime|requires a minimum deployment target .* simulator|Unable to boot (the )?Simulator|Failed to (boot|launch) .*Simulator|Simulator device failed/i, "the destination: no matching simulator or runtime, or it would not start"],
  [/Could not resolve package dependencies|Failed to resolve dependencies|package resolution|Missing package product|Package\.resolved file is (corrupted|out of date)/i, "Swift packages were not resolved (with resolution turned off they must already be checked out)"],
  [/missingEntitlement|errSecMissingEntitlement|-34018\b|A required entitlement isn't present/i, "a missing entitlement: an unsigned build (CODE_SIGNING_ALLOWED=NO) carries no entitlements, so keychain groups, app groups and similar fail at run time"],
  [/xcodebuild: error: .*(does not contain a scheme|is not a workspace|The project named|cannot be opened|Unknown build action)/i, "xcodebuild could not start: the project, scheme or action named does not exist"],
  [/Testing cancelled because the build failed|Test runner exited before starting|Early unexpected exit|The test runner (crashed|hung|timed out)|failed to load the test bundle|Application failed preflight checks/i, "the tests never started"],
];
const LOC = /^(\/[^:\n]+|[\w.][^:\n]*?\.(?:swift|m|mm|h|c|cpp|metal|storyboard|xib|plist|xcconfig|strings)):(\d+)(?::(\d+))?:\s*(error|warning|note):\s*(.*)$/;

function shorten(file, root) {
  if (!file) return file;
  const r = root && file.startsWith(`${root}/`) ? file.slice(root.length + 1) : file;
  return r.replace(/^.*\/(SourcePackages\/checkouts|DerivedData)\//, "$1/");
}

/** Summarise an xcodebuild or swift build/test log given as text. */
export function readLog(text, { root = null } = {}) {
  const lines = text.replace(ANSI, "").replace(/\r/g, "").split("\n");
  const errors = [], warnings = [], tests = [], setup = [], seen = new Set();
  let status = null, xcSuite = null, xcTotal = null, xcFailed = 0, stTotal = null, stFailed = 0, stRunFailed = false, builtAt = 0, lastResultAt = 0;
  for (let k = 0; k < lines.length; k++) {
    const l = lines[k].trim();
    const m = LOC.exec(l);
    if (m) {
      const [, file, line, col, kind, msg] = m;
      const key = `${kind}\0${file}\0${line}\0${msg}`;
      if (seen.has(key)) continue; // xcodebuild prints each diagnostic once per compile and again in a summary
      seen.add(key);
      // an XCTest failure is printed as an error on the test's line
      const xct = /^-\[(\S+) (\S+)\] : (.*)$/.exec(msg) || /^(\S+?)\.(\S+?)\(?\)? ?: (.*)$/.exec(msg);
      if (kind === "error" && xct && /XCT|failed|Assert/i.test(msg)) { tests.push({ test: `${xct[1]}/${xct[2]}`, file: shorten(file, root), line: +line, message: xct[3].slice(0, 300), at: k + 1 }); continue; }
      (kind === "error" ? errors : kind === "warning" ? warnings : []).push({ file: shorten(file, root), line: +line, col: col ? +col : null, message: msg.slice(0, 300), at: k + 1 });
      continue;
    }
    // Swift Testing: "✘ Test name() recorded an issue at File.swift:12:5: message"
    const st = /(?:✘|􀢄)\s*Test (.+?) recorded an issue at ([^:]+):(\d+):(\d+): (.*)$/.exec(l);
    if (st) { for (const [re, why] of SETUP) if (re.test(st[5]) && !setup.some((s) => s.why === why)) setup.push({ why, line: l.slice(0, 240), at: k + 1 });
      const key = `st\0${st[1]}\0${st[3]}`; if (!seen.has(key)) { seen.add(key); tests.push({ test: st[1], file: st[2], line: +st[3], message: st[5].slice(0, 300), at: k + 1 }); } continue; }
    const linker = /^(?:ld|clang): warning: (.*)$/.exec(l);
    if (linker) {
      if (!seen.has(`plain\0${l}`)) { seen.add(`plain\0${l}`); warnings.push({ file: null, line: null, col: null, message: l.slice(0, 300), at: k + 1 }); }
      continue;
    }
    const plain = /^(?:error|fatal error|ld|clang): (.*)$/.exec(l) || /^xcodebuild: error: (.*)$/.exec(l);
    if (plain && !/^error: Build failed|^error: emit-module command failed|^error: fatalError$/.test(l)) {
      const key = `plain\0${l}`;
      if (!seen.has(key)) { seen.add(key); errors.push({ file: null, line: null, col: null, message: l.slice(0, 300), at: k + 1 }); }
    }
    // the command line xcodebuild echoes names flags, not failures
    if (!/^\S*xcodebuild\s+-?\w/.test(l)) for (const [re, why] of SETUP) if (re.test(l) && !setup.some((s) => s.why === why)) setup.push({ why, line: l.slice(0, 240), at: k + 1 });
    let x;
    // XCTest prints one summary per bundle and a total ("All tests"); Swift Testing prints its own. Each ran
    // count is kept apart: an XCTest "Executed 0 tests" beside a Swift Testing run of 8 means 8 ran.
    if ((x = /Test Suite '(.+?)' (passed|failed) at/.exec(l))) xcSuite = x[1];
    if ((x = /Executed (\d+) tests?, with (\d+) failures?/.exec(l)) && (xcSuite === "All tests" || xcTotal === null)) { xcTotal = +x[1]; xcFailed = +x[2]; }
    if (/^Executed \d+ tests?, with|Test run with \d+ tests? .*(?:passed|failed)/.test(l)) lastResultAt = k + 1;
    if ((x = /Test run with (\d+) tests? (?:in \d+ suites? )?(passed|failed)/.exec(l))) { stTotal = (stTotal || 0) + +x[1]; stRunFailed ||= x[2] === "failed"; }
    if (/^(?:✘|􀢄) Test (?!run with )\S.* failed after/.test(l)) stFailed++;
    if (/\*\* (TEST )?BUILD FAILED \*\*|^error: Build failed|Testing cancelled because the build failed/.test(l)) status = "build failed";
    else if (/\*\* TEST FAILED \*\*/.test(l) && status !== "build failed") status = "tests failed";
    else if (/\*\* TEST SUCCEEDED \*\*/.test(l) && !status) status = "passed";
    else if (/\*\* (BUILD|ANALYZE|CLEAN) SUCCEEDED \*\*/.test(l) && !status) status = "built";
    else if (/^Build complete!/.test(l)) builtAt = k + 1;
  }
  const executed = xcTotal === null && stTotal === null ? null : (xcTotal || 0) + (stTotal || 0);
  // `swift test` builds first and prints "Build complete!" before any test runs, so what follows it decides.
  // An error printed before a result line is the program's own output; one after it is a crash.
  if (!status) {
    if (errors.length && !builtAt) status = "build failed";
    else if (tests.length || xcFailed || stFailed || stRunFailed || errors.some((e) => e.at > Math.max(builtAt, lastResultAt))) status = "tests failed";
    else if (executed) status = "passed";
    else if (builtAt) status = "built";
    else if (setup.length) status = "could not start";
    else status = "unknown: no result line found (was the log cut short, or piped through a formatter?)";
  }
  if (status === "build failed" && !errors.length && setup.length) status = "could not start";
  const failedCount = executed === null ? null : xcFailed + stFailed;
  const ranNothing = executed === 0 || (executed === null && /No matching test cases were run/.test(text));
  return { kind: "log", status, errors, warnings, tests, setup, executed, failedCount, ranNothing };
}

function xcresulttool(args) {
  return JSON.parse(execFileSync("xcrun", ["xcresulttool", ...args], { encoding: "utf8", maxBuffer: 256 * 1024 * 1024, stdio: ["ignore", "pipe", "pipe"] }));
}

/** Summarise an .xcresult bundle through xcresulttool. */
export function readBundle(dir, { root = null } = {}) {
  const out = { kind: "xcresult", status: null, errors: [], warnings: [], tests: [], setup: [], executed: null, failedCount: null, ranNothing: false };
  const loc = (u) => {
    const m = /file:\/\/([^#]+)#.*?StartingLineNumber=(\d+)/.exec(u || "");
    return m ? { file: shorten(decodeURIComponent(m[1]), root), line: +m[2] + 1 } : { file: null, line: null };
  };
  let build = null;
  try { build = xcresulttool(["get", "build-results", "--path", dir]); } catch { /* a test-only bundle */ }
  if (build) {
    for (const e of build.errors || []) out.errors.push({ ...loc(e.sourceURL), col: null, message: (e.message || "").slice(0, 300) });
    for (const w of build.warnings || []) out.warnings.push({ ...loc(w.sourceURL), col: null, message: (w.message || "").slice(0, 300) });
    out.status = build.status === "succeeded" ? "built" : build.status === "failed" ? "build failed" : build.status;
  }
  let summary = null;
  try { summary = xcresulttool(["get", "test-results", "summary", "--path", dir]); } catch { /* not a test run */ }
  if (summary) {
    out.executed = (summary.passedTests || 0) + (summary.failedTests || 0) + (summary.skippedTests || 0) + (summary.expectedFailures || 0);
    out.failedCount = summary.failedTests || 0;
    out.ranNothing = out.executed === 0;
    for (const f of summary.testFailures || []) out.tests.push({ test: f.testIdentifierString || f.testName, file: null, line: null, message: (f.failureText || "").slice(0, 300), target: f.targetName });
    if (summary.result === "Passed") out.status = "passed";
    else if (summary.result === "Failed" && out.status !== "build failed") out.status = out.failedCount ? "tests failed" : out.status || "failed";
  }
  for (const t of [...out.tests, ...out.errors]) for (const [re, why] of SETUP) if (re.test(t.message) && !out.setup.some((s) => s.why === why)) out.setup.push({ why, line: t.message });
  if (!out.status) out.status = "unknown: xcresulttool returned neither build nor test results";
  return out;
}

export function readResult(p, opts) {
  if (/\.xcresult\/?$/.test(p) || (fs.existsSync(p) && fs.statSync(p).isDirectory())) return { path: p, ...readBundle(p, opts) };
  return { path: p, ...readLog(fs.readFileSync(p, "utf8"), opts) };
}

// ------------------------------------------------------------------------------------------------- text

const at = (x) => (x.file ? `${x.file}${x.line ? `:${x.line}` : ""}` : "(no file)");

export function resultText(r) {
  const out = [`${r.path}: ${r.status}`];
  if (r.setup.length) {
    out.push("", "From how it was run, not from the code:");
    for (const s of r.setup) out.push(`  ${s.why}${s.at ? ` (log line ${s.at})` : ""}`, `    ${s.line}`);
  }
  if (r.errors.length) {
    out.push("", `First error${r.errors.length > 1 ? ` (of ${r.errors.length})` : ""}:`, `  ${at(r.errors[0])}: ${r.errors[0].message}`);
    if (r.errors.length > 1) { out.push("Then:"); for (const e of r.errors.slice(1, 6)) out.push(`  ${at(e)}: ${e.message}`); }
    if (r.errors.length > 6) out.push(`  and ${r.errors.length - 6} more`);
  }
  if (r.tests.length) {
    out.push("", `Failed checks (${r.tests.length}${r.failedCount != null && r.failedCount !== r.tests.length ? `, in ${r.failedCount} failed test(s)` : ""}):`);
    for (const t of r.tests.slice(0, 15)) out.push(`  ${t.test}  ${at(t)}`, `    ${t.message}`);
    if (r.tests.length > 15) out.push(`  and ${r.tests.length - 15} more`);
  }
  if (r.executed != null) out.push("", `Tests run: ${r.executed}${r.ranNothing ? " (no test ran: check the -only-testing or --filter name)" : ""}`);
  if (r.warnings.length) {
    out.push("", `Warnings: ${r.warnings.length} distinct`);
    for (const w of r.warnings.slice(0, 8)) out.push(`  ${at(w)}: ${w.message}`);
    if (r.warnings.length > 8) out.push(`  and ${r.warnings.length - 8} more`);
  }
  if (r.kind === "log" && r.status.startsWith("unknown")) out.push("", "No xcodebuild or swift result line was found. Read the end of the log yourself.");
  return out.join("\n");
}

export function projectsText(projects, root) {
  if (!projects.length) return `No .xcodeproj found in ${root} (tracked or on disk). A project generated from project.yml or Project.swift has to be generated first, which writes files: do it in a copy.`;
  const out = [];
  for (const p of projects) {
    out.push(`${p.project}${p.tracked ? "" : " (not tracked by Git: generated or ignored; it may be stale against its source)"}`);
    if (p.error) { out.push(`  could not read: ${p.error}`); continue; }
    for (const t of p.targets) {
      const swift = t.files.filter((f) => f.endsWith(".swift"));
      out.push(`  target ${t.name} (${t.type}), module ${t.module}: ${swift.length} Swift file(s)${t.folders.length ? ` from synchronized folder(s) ${t.folders.join(", ")}` : ""}`);
      const dirs = [...new Set(swift.map((f) => P.dirname(f)))];
      if (dirs.length) out.push(`    folders: ${dirs.slice(0, 8).join(", ")}${dirs.length > 8 ? ` and ${dirs.length - 8} more` : ""}`);
      if (t.dependsOn.length) out.push(`    depends on targets: ${t.dependsOn.join(", ")}`);
      if (t.packageProducts.length) out.push(`    links package products: ${t.packageProducts.join(", ")}`);
      if (t.testHost) out.push(`    tests run inside the app: ${t.testHost}`);
    }
    if (p.schemes.length) for (const s of p.schemes) out.push(`  scheme ${s.name}: builds ${s.builds.join(", ") || "nothing listed"}; tests ${s.tests.join(", ") || "none"}${s.testPlans.length ? `; test plans ${s.testPlans.join(", ")}` : ""}`);
    else out.push("  no shared schemes: `xcodebuild -list -json` shows the ones Xcode makes");
  }
  out.push("", "Read from project.pbxproj and shared .xcscheme files. Schemes made on the fly for package products, user schemes, build rules, #if conditions and script-generated files are not included.");
  return out.join("\n");
}

function main(argv) {
  const cmd = argv[0];
  let root = process.cwd(), json = false;
  const rest = [];
  for (let k = 1; k < argv.length; k++) {
    if (argv[k] === "--root") root = path.resolve(argv[++k]);
    else if (argv[k] === "--json") json = true;
    else rest.push(argv[k]);
  }
  if (cmd === "targets") {
    let top = root, files = [];
    try {
      top = execFileSync("git", ["rev-parse", "--show-toplevel"], { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
      files = execFileSync("git", ["-c", "core.quotepath=false", "ls-files", "-z", "--cached", "--others", "--exclude-standard"], { cwd: top, encoding: "utf8", maxBuffer: 256 * 1024 * 1024 }).split("\0").filter(Boolean);
    } catch { /* not a Git checkout: synchronized folders cannot be listed */ }
    const projects = xcodeProjects(top, files);
    console.log(json ? JSON.stringify(projects, null, 2) : projectsText(projects, top));
    return projects.some((p) => p.error) ? 2 : 0;
  }
  if (cmd === "result" && rest.length) {
    const results = [];
    for (const p of rest) {
      try { results.push(readResult(p, { root: process.cwd() })); } catch (e) { console.error(`${p}: ${e.message.split("\n")[0]}`); return 2; }
    }
    console.log(json ? JSON.stringify(results, null, 2) : results.map(resultText).join("\n\n"));
    return 0;
  }
  console.error("Usage: node xcode.mjs targets [--root <repo>] [--json]\n       node xcode.mjs result <build.log | run.xcresult>... [--json]");
  return 2;
}

if (fs.existsSync(process.argv[1] ?? "") && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { process.exitCode = main(process.argv.slice(2)); } catch (e) { console.error(e.message); process.exitCode = 2; }
}
