#!/usr/bin/env node
// How big is this refactor, what is the code written in, and what could prove it unchanged? Read-only: it reads the
// tracked files of a Git checkout and its history, runs nothing from the project and writes nothing.
//
//   node measure.mjs [path...] [--root <checkout>] [--since "12 months ago"] [--unit-lines <n>] [--top <n>] [--json]
//
// Paths limit the measurement to part of the repository (a folder or a file). It reports:
//   size        tracked files and lines, split into code, tests, generated, and vendored or built
//   languages   lines of code per language
//   toolchain   build, type-check, test, lint and mutation tools the repository declares, as commands to try.
//               Found by file name and manifest text; none of them is run here.
//   proof       how much test code stands beside the code, and which units have none
//   units       the code divided into pieces small enough for one agent to read whole (--unit-lines, default 3000)
//   hotspots    files that changed most often since --since, weighted by size
//
// Limits. Kinds are judged from paths, names and the first lines of a file: a test folder with an unusual name
// counts as code, and a generated file with no header counts as code. Lines are physical lines, comments and blanks
// included. Languages are recognised by file extension. A command listed under toolchain may need installing first.
import fs from "node:fs";
import path from "node:path";
import { UsageError, parseArgs, repoRoot, scopesFrom, inventory, unitsOf, history, fmt, invokedDirectly, isVendored, isTestPath, vendoredFolder, languageOf, git } from "./lib/repo.mjs";

const SPEC = { root: "string", since: "string", "unit-lines": "number", top: "number", json: "boolean", help: "boolean" };
const USAGE = 'Usage: measure.mjs [path...] [--root <checkout>] [--since "12 months ago"] [--unit-lines <n>] [--top <n>] [--json]';

const readText = (root, file) => { try { return fs.readFileSync(path.join(root, file), "utf8"); } catch { return ""; } };

// What the repository declares it is built, checked and tested with. Each entry: [what it is for, command, where it was found].
export function toolchain(root, tracked) {
  const names = new Map();
  // A manifest inside a test fixture or a vendored folder describes that sample, not this project. Prefer the shallowest.
  const depth = (f) => f.split("/").length;
  for (const f of tracked) {
    if (isVendored(f) || isTestPath(f)) continue;
    const b = path.posix.basename(f);
    if (!names.has(b) || depth(f) < depth(names.get(b))) names.set(b, f);
  }
  const has = (b) => names.has(b);
  const anyExt = (re) => tracked.find((f) => re.test(f));
  const found = [];
  const add = (purpose, command, from) => found.push({ purpose, command, from });

  if (has("package.json")) {
    // The manifest may sit below the root (web/package.json); its lock file is beside it or at the root.
    const manifest = names.get("package.json");
    const beside = path.posix.dirname(manifest);
    const lock = (name) => tracked.includes(name) || tracked.includes(path.posix.join(beside, name));
    const manager = lock("pnpm-lock.yaml") ? "pnpm" : lock("yarn.lock") ? "yarn" : lock("bun.lockb") || lock("bun.lock") ? "bun" : "npm";
    let pkg = {};
    try { pkg = JSON.parse(readText(root, manifest) || "{}"); } catch { /* unreadable manifest: fall through with none */ }
    const scripts = pkg.scripts || {};
    for (const [name, purpose] of [["build", "build"], ["typecheck", "type-check"], ["type-check", "type-check"], ["tsc", "type-check"], ["lint", "lint"], ["test", "test"], ["test:unit", "test"], ["test:e2e", "test (end to end)"]]) {
      if (scripts[name]) add(purpose, `${manager} run ${name}`, manifest);
    }
    const deps = { ...pkg.dependencies, ...pkg.devDependencies };
    if (deps["@stryker-mutator/core"]) add("mutation", "npx stryker run", manifest);
    if (deps["fast-check"]) add("property tests", "fast-check is installed", manifest);
  }
  if (!found.some((t) => t.purpose === "test") && tracked.some((f) => /\.test\.(mjs|cjs|js)$/.test(f) && !isVendored(f))) add("test", "node --test", "*.test.js, .mjs or .cjs files");
  if (has("tsconfig.json")) add("type-check", "npx tsc --noEmit", names.get("tsconfig.json"));
  if (has("deno.json") || has("deno.jsonc")) { add("type-check", "deno check .", "deno.json"); add("test", "deno test", "deno.json"); }

  const py = ["pyproject.toml", "setup.cfg", "tox.ini", "pytest.ini", "setup.py", "requirements.txt", "requirements-dev.txt", "noxfile.py"].filter(has);
  if (py.length || anyExt(/\.py$/)) {
    const text = py.map((f) => readText(root, names.get(f))).join("\n");
    if (/pytest/.test(text) || has("pytest.ini") || has("conftest.py")) add("test", "pytest", py[0] || "conftest.py");
    else if (anyExt(/(^|\/)test_[^/]+\.py$/)) add("test", "python -m unittest", "test_*.py files");
    if (/\bmypy\b/.test(text) || has("mypy.ini")) add("type-check", "mypy .", py[0] || "mypy.ini");
    if (/\bpyright\b/.test(text) || has("pyrightconfig.json")) add("type-check", "pyright", py[0] || "pyrightconfig.json");
    if (/\bruff\b/.test(text) || has("ruff.toml")) add("lint", "ruff check .", py[0] || "ruff.toml");
    if (/\bmutmut\b/.test(text)) add("mutation", "mutmut run", py[0]);
    if (/\bhypothesis\b/.test(text)) add("property tests", "hypothesis is declared", py[0]);
  }
  if (has("go.mod")) { add("build", "go build ./...", names.get("go.mod")); add("type-check", "go vet ./...", names.get("go.mod")); add("test", "go test ./...", names.get("go.mod")); }
  if (has("Cargo.toml")) {
    add("type-check", "cargo check --all-targets", names.get("Cargo.toml")); add("lint", "cargo clippy --all-targets", names.get("Cargo.toml")); add("test", "cargo test", names.get("Cargo.toml"));
    if (has("mutants.toml")) add("mutation", "cargo mutants", names.get("mutants.toml"));
  }
  if (has("pom.xml")) {
    add("test", "mvn -q verify", names.get("pom.xml"));
    if (/pitest/.test(readText(root, names.get("pom.xml")))) add("mutation", "mvn org.pitest:pitest-maven:mutationCoverage", names.get("pom.xml"));
  }
  const gradle = ["build.gradle", "build.gradle.kts"].find(has);
  if (gradle) {
    add("test", has("gradlew") ? "./gradlew check" : "gradle check", names.get(gradle));
    if (/pitest/.test(readText(root, names.get(gradle)))) add("mutation", "./gradlew pitest", names.get(gradle));
  }
  if (has("build.sbt")) add("test", "sbt test", "build.sbt");
  const dotnet = anyExt(/\.(sln|csproj|fsproj)$/);
  if (dotnet) { add("build", "dotnet build", dotnet); add("test", "dotnet test", dotnet); }
  if (has("Package.swift")) { add("build", "swift build", names.get("Package.swift")); add("test", "swift test", names.get("Package.swift")); }
  const xcode = anyExt(/\.xcodeproj\/project\.pbxproj$/);
  if (xcode) add("test", "xcodebuild test -scheme <scheme>", path.posix.dirname(xcode));
  if (has("CMakeLists.txt")) { add("build", "cmake -S . -B build && cmake --build build", names.get("CMakeLists.txt")); add("test", "ctest --test-dir build", names.get("CMakeLists.txt")); }
  else if (has("Makefile")) {
    const targets = new Set([...readText(root, names.get("Makefile")).matchAll(/^([A-Za-z][\w-]*):/gm)].map((m) => m[1]));
    for (const t of ["build", "check", "test", "lint"]) if (targets.has(t)) add(t === "check" ? "test" : t, `make ${t}`, names.get("Makefile"));
  }
  if (has("Gemfile")) {
    const text = readText(root, names.get("Gemfile"));
    add("test", /rspec/.test(text) ? "bundle exec rspec" : "bundle exec rake test", names.get("Gemfile"));
    if (/rubocop/.test(text)) add("lint", "bundle exec rubocop", names.get("Gemfile"));
    if (/sorbet|steep/.test(text)) add("type-check", /sorbet/.test(text) ? "bundle exec srb tc" : "bundle exec steep check", names.get("Gemfile"));
  }
  if (has("composer.json")) {
    const text = readText(root, names.get("composer.json"));
    if (/phpunit/.test(text)) add("test", "vendor/bin/phpunit", names.get("composer.json"));
    if (/phpstan/.test(text)) add("type-check", "vendor/bin/phpstan analyse", names.get("composer.json"));
    if (/psalm/.test(text)) add("type-check", "vendor/bin/psalm", names.get("composer.json"));
    if (/infection/.test(text)) add("mutation", "vendor/bin/infection", names.get("composer.json"));
  }
  if (has("mix.exs")) { add("test", "mix test", "mix.exs"); add("type-check", "mix dialyzer", "mix.exs"); }

  const ci = tracked.filter((f) => /^\.github\/workflows\/[^/]+\.ya?ml$|^\.gitlab-ci\.yml$|^\.circleci\/config\.yml$|^Jenkinsfile$|^azure-pipelines\.yml$|^bitbucket-pipelines\.yml$|^\.buildkite\/pipeline\.yml$/.test(f));
  const seen = new Set();
  return { tools: found.filter((t) => !seen.has(t.purpose + t.command) && seen.add(t.purpose + t.command)), ci };
}

export function measure(root, { scopes = [], since = "12 months ago", unitLines = 3000, top = 15 } = {}) {
  const files = inventory(root, { scopes });
  const sum = (kind, key) => files.filter((f) => f.kind === kind).reduce((n, f) => n + (key ? f[key] : 1), 0);
  const size = Object.fromEntries(["code", "test", "generated", "vendored", "other"].map((k) => [k, { files: sum(k), lines: sum(k, "lines") }]));
  const langs = new Map();
  for (const f of files) if (f.kind === "code") langs.set(f.lang, (langs.get(f.lang) || 0) + f.lines);
  const languages = [...langs.entries()].sort((a, b) => b[1] - a[1]).map(([language, lines]) => ({ language, lines }));

  const units = unitsOf(files, unitLines);
  const commits = history(root, { since, scopes });
  const churn = new Map();
  for (const c of commits) for (const f of c.files) churn.set(f, (churn.get(f) || 0) + 1);
  const byPath = new Map(files.map((f) => [f.path, f]));
  for (const u of units) u.commits = u.files.reduce((n, f) => n + (churn.get(f) || 0), 0);
  const hotspots = [...churn.entries()]
    .map(([file, n]) => ({ file, commits: n, lines: byPath.get(file)?.lines || 0, kind: byPath.get(file)?.kind }))
    .filter((h) => h.kind === "code" && h.commits > 1)
    .sort((a, b) => b.commits * Math.sqrt(b.lines) - a.commits * Math.sqrt(a.lines))
    .slice(0, top);

  const codeUnits = units.filter((u) => u.codeLines > 0);
  const untested = codeUnits.filter((u) => u.testLines === 0);
  // Tests often live in a tree of their own, so a unit with no test files inside it is not proof of no tests.
  const testTrees = units.filter((u) => u.codeLines === 0 && u.testLines > 0).map((u) => u.id);
  // The build, test and CI files usually sit above a scoped folder, so tools are read from the whole repository.
  const { tools, ci } = toolchain(root, scopes.length ? git(root, ["ls-files", "-z"]).split("\0").filter(Boolean) : files.map((f) => f.path));
  const have = (purpose) => tools.some((t) => t.purpose.startsWith(purpose));
  // Source files left out because a folder's name says vendored or built: named, so a wrong call can be seen.
  const setAside = new Map();
  for (const f of files) { const d = f.kind === "vendored" && languageOf(f.path) ? vendoredFolder(f.path) : null; if (d) setAside.set(d, (setAside.get(d) || 0) + 1); }
  const setAsideFolders = [...setAside.entries()].sort((a, b) => b[1] - a[1]).map(([folder, count]) => ({ folder, files: count }));
  return {
    tool: "measure", root, scopes, since, unitLines,
    size, languages, setAsideFolders, toolchain: tools, ci,
    proof: {
      testToCodeLines: size.code.lines ? +(size.test.lines / size.code.lines).toFixed(2) : null,
      unitsWithCode: codeUnits.length, unitsWithoutTestsInside: untested.length, separateTestTrees: testTrees,
      has: { tests: have("test"), typeCheck: have("type-check"), mutation: have("mutation"), ci: ci.length > 0 },
    },
    units: units.map(({ files: list, ...u }) => ({ ...u, fileCount: list.length })),
    oversized: units.filter((u) => u.oversized).map((u) => u.id),
    hotspots, commitsRead: commits.length,
  };
}

function render(m, top) {
  const out = [`measure: ${m.root}${m.scopes.length ? ` (${m.scopes.join(", ")})` : ""}`];
  const s = m.size;
  out.push("", "Size", `  code       ${fmt(s.code.lines)} lines in ${fmt(s.code.files)} files`, `  tests      ${fmt(s.test.lines)} lines in ${fmt(s.test.files)} files`);
  if (s.generated.files) out.push(`  generated  ${fmt(s.generated.lines)} lines in ${fmt(s.generated.files)} files (out of scope unless their generator is the target)`);
  if (s.vendored.files) out.push(`  vendored or built  ${fmt(s.vendored.files)} files (out of scope)`);
  if (m.setAsideFolders.length) out.push(`    set aside by folder name; if one of these holds this project's own source, name it to the user: ${m.setAsideFolders.slice(0, 6).map((d) => `${d.folder} (${d.files})`).join(", ")}${m.setAsideFolders.length > 6 ? `, and ${m.setAsideFolders.length - 6} more` : ""}`);
  out.push("", "Languages");
  for (const l of m.languages.slice(0, 8)) out.push(`  ${l.language.padEnd(14)} ${fmt(l.lines)} lines (${Math.round((100 * l.lines) / (s.code.lines || 1))}%)`);
  if (!m.languages.length) out.push("  no file in a recognised programming language");
  out.push("", "Toolchain declared by the repository (found, not run)");
  for (const t of m.toolchain) out.push(`  ${t.purpose.padEnd(17)} ${t.command}   [${t.from}]`);
  if (!m.toolchain.length) out.push("  none recognised: read the README and CI files for how this project builds and tests");
  if (m.ci.length) out.push(`  CI              ${m.ci.slice(0, 4).join(", ")}${m.ci.length > 4 ? ` and ${m.ci.length - 4} more` : ""}`);
  const p = m.proof;
  out.push("", "Proof available");
  out.push(`  test lines per code line   ${p.testToCodeLines ?? "n/a"}`);
  out.push(`  type checker ${p.has.typeCheck ? "declared" : "not found"}; tests ${p.has.tests ? "declared" : "not found"}; mutation tool ${p.has.mutation ? "declared" : "not found"}; CI ${p.has.ci ? "present" : "not found"}`);
  out.push(`  units with code: ${p.unitsWithCode}; with no test file inside them: ${p.unitsWithoutTestsInside}${p.separateTestTrees.length ? ` (tests also live apart, in ${p.separateTestTrees.slice(0, 3).join(", ")})` : ""}`);
  const units = [...m.units].sort((a, b) => b.lines - a.lines);
  out.push("", `Units (${units.length} at up to ${fmt(m.unitLines)} lines each; largest first)`);
  for (const u of units.slice(0, top)) out.push(`  ${u.id.padEnd(44)} ${fmt(u.codeLines).padStart(7)} code ${fmt(u.testLines).padStart(7)} test  ${String(u.commits).padStart(4)} commits  ${u.lang || ""}${u.oversized ? "  OVERSIZED: one file larger than a unit" : ""}`);
  if (units.length > top) out.push(`  and ${units.length - top} more (--json lists all)`);
  out.push("", `Hotspots (most changed since ${m.since}, ${fmt(m.commitsRead)} commits read)`);
  for (const h of m.hotspots) out.push(`  ${String(h.commits).padStart(4)} commits  ${fmt(h.lines).padStart(6)} lines  ${h.file}`);
  if (!m.hotspots.length) out.push("  none: no code file changed more than once in that time");
  out.push("", "Not measured", "  - whether any listed command works, how long it takes, or what the tests actually cover", "  - dependencies between units (use the language's own tools: the compiler, the language server, an import graph)", "  - code reached only at run time: reflection, routes, templates, configuration");
  return out.join("\n");
}

function main(argv) {
  const o = parseArgs(argv, SPEC);
  if (o.help) { console.log(USAGE); return 0; }
  const root = repoRoot(path.resolve(o.root || "."));
  const scopes = scopesFrom(root, path.resolve(o.root || "."), o._);
  const top = o.top || 15;
  const m = measure(root, { scopes, since: o.since || "12 months ago", unitLines: o["unit-lines"] || 3000, top });
  console.log(o.json ? JSON.stringify(m, null, 1) : render(m, top));
  return 0;
}

if (invokedDirectly(import.meta.url)) {
  try { process.exitCode = main(process.argv.slice(2)); }
  catch (error) {
    if (!(error instanceof UsageError)) throw error;
    console.error(`${error.message}\n${USAGE}`);
    process.exitCode = 2;
  }
}
