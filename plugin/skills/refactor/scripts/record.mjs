#!/usr/bin/env node
// The record of a refactor that is larger than one sitting: every unit of code, what was decided about it and how
// that was shown, kept in a folder of the repository and checked against Git so it cannot drift from what happened.
//
//   node record.mjs init   <folder> [path...] [--base <commit>] [--unit-lines <n>]
//   node record.mjs set    <folder> <unit> [--state todo|doing|reshaped|left|deferred|out] [--proof run|checked|read|none]
//                          [--how <text>] [--branch <name>] [--commit <sha>] [--found <text>]... [--left "<file>: <reason>"]...
//                          [--left-rest <reason>] [--adopt <file or folder>]...
//   node record.mjs stage  <folder> target|between|sweep --state done|stopped --how <text>
//   node record.mjs decide <folder> <text>
//   node record.mjs show   <folder> <unit>
//   node record.mjs status <folder> [--json]
//   node record.mjs check  <folder>
//
// `init` lists every tracked code and test file at --base (default HEAD), divides them into units (--unit-lines,
// default 3000) and writes record.json and RECORD.md into the folder. Paths limit the record to part of the repository.
// A record also holds the three stages that are not a unit: the target (chosen by competing designs and piloted),
// the pass between units, and the sweep. `stage` settles one: done, with how it was done, or stopped, with why and
// where it stands. A campaign that ends after reshaping inside units has stopped two stages, and the record says so.
// `set` records a decision about one unit. A unit marked reshaped needs --proof and --how; one marked left, deferred
// or out needs --how, which is the reason. --found notes something that looks wrong and was kept; --left gives the
// reason one file in a reshaped unit was not touched, and --left-rest gives one reason to every file of the unit that
// has not changed and has none. --adopt gives the unit a file or folder created since the record began, which no
// unit owns. A unit name holding braces, * or # needs quotes in a shell. `decide` appends to the decisions log.
// `show` prints one unit with its files, for the worker taking it. `status` compares the record with Git: what
// changed since the base, what is marked done but did not change, what changed but is not marked, and which files
// belong to no unit. A recorded commit that is not in the current branch's history is listed as worth a look, not
// as a failure, because a squash or a rebase lands the same work under a new commit. `check` is `status` that
// exits 1 while anything is open.
//
// RECORD.md is written from record.json on every change; edit through this script, not by hand. Proof grades:
// run (old and new were executed and compared), checked (a compiler, type checker or refactoring tool guarantees
// it), read (reasoned from the code only), none. Limits. Line counts and file lists come from Git and are exact;
// states, proof grades and reasons are what was entered and are only as true as the entry. The script cannot tell
// whether a comparison was really run. If the folder is one Git ignores, the record exists only in this checkout.
import fs from "node:fs";
import path from "node:path";
import { UsageError, parseArgs, repoRoot, revParse, git, scopesFrom, inventory, unitsOf, unitFor, vendoredFolder, languageOf, fmt, invokedDirectly } from "./lib/repo.mjs";

const SPEC = { base: "string", "unit-lines": "number", state: "string", proof: "string", how: "string", branch: "string", commit: "string", found: "list", left: "list", "left-rest": "string", adopt: "list", json: "boolean", help: "boolean" };
const USAGE = "Usage: record.mjs init|set|stage|decide|show|status|check <folder> ...  (see the top of this file)";
const STATES = ["todo", "doing", "reshaped", "left", "deferred", "out"];
const PROOFS = ["run", "checked", "read", "none"];
// The parts of a campaign that are not a unit. Each ends done, or stopped with the reason; neither is silent.
const STAGES = [
  ["target", "The target: designs that differ in kind, judged by replaying real past changes, piloted on unlike units"],
  ["between", "Between units: interfaces, boundaries and shared rules, one parallel change at a time"],
  ["sweep", "Sweep: old forms removed, every reshaped unit checked against the target once more"],
];
const today = () => new Date().toISOString().slice(0, 10);
const rel = (root, p) => path.relative(root, path.resolve(p)).split(path.sep).join("/") || ".";
/** Every path that differs from the starting commit: committed, uncommitted and new. */
const changedSince = (root, base) => new Set([
  ...git(root, ["diff", "--name-only", "--no-renames", "-z", base]).split("\0"),
  ...git(root, ["ls-files", "-o", "--exclude-standard", "-z"]).split("\0"),
].filter(Boolean));

function load(folder) {
  const file = path.join(folder, "record.json");
  if (!fs.existsSync(file)) throw new UsageError(`There is no record in ${folder}. Run: record.mjs init ${folder}`);
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

const cell = (text) => String(text || "").replace(/\\/g, "\\\\").replace(/\|/g, "\\|").replace(/\s*\n\s*/g, " ");

export function renderMarkdown(rec) {
  const count = (s) => rec.units.filter((u) => u.state === s).length;
  const lines = (s) => rec.units.filter((u) => u.state === s).reduce((n, u) => n + u.lines, 0);
  const total = rec.units.reduce((n, u) => n + u.lines, 0);
  const out = ["# Refactor record", "", "Written by `record.mjs` from `record.json`. Change it through the script.", ""];
  out.push(`Starting commit: \`${rec.base}\`. Started ${rec.created}. ${rec.units.length} units, ${fmt(total)} lines of code and tests${rec.scopes.length ? `, limited to ${rec.scopes.join(", ")}` : ""}.`, "");
  out.push(STATES.filter((s) => count(s)).map((s) => `${s} ${count(s)} (${fmt(lines(s))} lines)`).join(" · "), "");
  out.push("| Unit | State | Proof | How it was shown unchanged, or why it was left | Found and kept | Branch, commit | Lines |", "|---|---|---|---|---|---|---|");
  for (const u of rec.units) out.push(`| \`${u.id}\` | ${u.state} | ${u.proof || ""} | ${cell(u.how)} | ${cell((u.found || []).join("; "))} | ${cell([u.branch, u.commit && u.commit.slice(0, 10)].filter(Boolean).join(" "))} | ${fmt(u.lines)} |`);
  if ((rec.stages || []).length) out.push("", "## Stages", "", ...rec.stages.map((s) => `- **${s.id}** (${s.state}): ${s.title}.${s.how ? ` ${cell(s.how)}` : ""}`));
  const left = rec.units.flatMap((u) => Object.entries(u.left || {}).map(([file, why]) => `- \`${file}\`: ${why}`));
  if (left.length) out.push("", "## Files left alone inside reshaped units", "", ...left);
  if (rec.decisions.length) out.push("", "## Decisions", "", ...rec.decisions.map((d) => `- ${d.date}: ${d.text}`));
  return out.join("\n") + "\n";
}

function save(folder, rec) {
  fs.mkdirSync(folder, { recursive: true });
  fs.writeFileSync(path.join(folder, "record.json"), JSON.stringify(rec, null, 1) + "\n");
  fs.writeFileSync(path.join(folder, "RECORD.md"), renderMarkdown(rec));
}

function init(root, folder, o) {
  if (fs.existsSync(path.join(folder, "record.json"))) throw new UsageError(`${folder} already holds a record. Use set, or start a new folder.`);
  const base = revParse(root, o.base || "HEAD");
  const scopes = scopesFrom(root, process.cwd(), o._.slice(2));
  const files = inventory(root, { rev: base, scopes });
  const units = unitsOf(files, o["unit-lines"] || 3000).map((u) => ({ ...u, state: "todo", proof: null, how: "", branch: "", commit: "", found: [], left: {}, updated: today() }));
  if (!units.length) throw new UsageError("No code or test files found at that commit and those paths.");
  const alone = units.length === 1;
  const stages = STAGES.map(([id, title]) => (alone && id !== "target"
    ? { id, title, state: "stopped", how: "one unit: nothing lies between units", updated: today() }
    : { id, title, state: "todo", how: "", updated: today() }));
  const rec = { version: 2, base, created: today(), unitLines: o["unit-lines"] || 3000, scopes, units, stages, decisions: [] };
  save(folder, rec);
  const skipped = files.filter((f) => f.kind === "generated" || f.kind === "vendored").length;
  console.log(`Recorded ${units.length} units, ${fmt(units.reduce((n, u) => n + u.lines, 0))} lines, at ${base.slice(0, 10)} in ${rel(root, folder)}.`);
  if (skipped) console.log(`${skipped} generated, vendored or built files are outside the record.`);
  const aside = new Map();
  for (const f of files) { const d = f.kind === "vendored" && languageOf(f.path) ? vendoredFolder(f.path) : null; if (d) aside.set(d, (aside.get(d) || 0) + 1); }
  const folders = [...aside.entries()].sort((a, b) => b[1] - a[1]);
  if (folders.length) console.log(`Set aside by folder name: ${folders.slice(0, 6).map(([d, n]) => `${d} (${n})`).join(", ")}${folders.length > 6 ? `, and ${folders.length - 6} more` : ""}. If one holds this project's own source it is not in the record: name it to the user.`);
  const oversized = units.filter((u) => u.oversized);
  if (oversized.length) console.log(`${oversized.length} unit(s) hold a single file larger than the limit: take each in more than one pass (${oversized.slice(0, 3).map((u) => u.id).join(", ")}).`);
  if (git(root, ["check-ignore", "-q", folder], { allowFail: true }) !== null) console.log(`Note: Git ignores ${rel(root, folder)}. The record exists only in this checkout; say so, or keep it in a tracked folder.`);
  console.log([
    "", "Before a unit is reshaped, the target (references/design.md):",
    "  1. replay.mjs on the hotspots measure.mjs listed: the past changes that were most scattered are what a design is judged against.",
    "  2. For the central units, at least two designs that differ in kind, each from a fresh agent reading one or two specialists, scored by a judge that wrote neither.",
    "  3. Pilot the winner on three unlike units, then write it down as the target every worker reads.",
    `  4. record.mjs stage ${rel(root, folder)} target --state done --how "<the designs that competed, the replay scores, the pilot units>"`,
    "The record stays open until the target, the pass between units and the sweep are each done, or stopped with the reason.",
  ].join("\n"));
  return 0;
}

function stage(folder, o) {
  const rec = load(folder);
  const s = (rec.stages || []).find((x) => x.id === o._[2]);
  if (!s) throw new UsageError(`Name a stage: ${STAGES.map(([id]) => id).join(", ")}.`);
  if (!["done", "stopped"].includes(o.state) || !o.how) throw new UsageError(`A stage is settled with --state done or --state stopped, and --how: what was done and what showed it, or why it stopped and where it stands.`);
  s.state = o.state; s.how = o.how; s.updated = today();
  save(folder, rec);
  console.log(`${s.id}: ${s.state}.`);
  return 0;
}

function find(rec, id) {
  const u = rec.units.find((x) => x.id === id);
  if (!u) throw new UsageError(`There is no unit ${id || "named"}. Units: ${rec.units.slice(0, 8).map((x) => x.id).join(", ")}${rec.units.length > 8 ? ", …" : ""}. Put a name that holds braces, * or # in quotes, or the shell rewrites it.`);
  return u;
}

function set(root, folder, o) {
  const rec = load(folder);
  const u = find(rec, o._[2] || "");
  if (o.state && !STATES.includes(o.state)) throw new UsageError(`State is one of: ${STATES.join(", ")}.`);
  if (o.proof && !PROOFS.includes(o.proof)) throw new UsageError(`Proof is one of: ${PROOFS.join(", ")}.`);
  if (o.state) u.state = o.state;
  if (o.proof) u.proof = o.proof;
  if (o.how) u.how = o.how;
  if (o.branch) u.branch = o.branch;
  if (o.commit) u.commit = revParse(root, o.commit);
  for (const text of o.found || []) if (!u.found.includes(text)) u.found.push(text);
  for (const entry of o.left || []) {
    const at = entry.indexOf(":");
    if (at < 1 || !entry.slice(at + 1).trim()) throw new UsageError(`--left takes "<file>: <reason>".`);
    const file = entry.slice(0, at).trim();
    if (!u.files.includes(file)) throw new UsageError(`${file} is not a file of unit ${u.id}.`);
    u.left[file] = entry.slice(at + 1).trim();
  }
  let rest = 0;
  if (o["left-rest"]) {
    const changed = changedSince(root, rec.base);
    for (const f of u.files) if (!changed.has(f) && !u.left[f]) { u.left[f] = o["left-rest"]; rest++; }
  }
  for (const given of o.adopt || []) {
    // A path as typed from the current folder, or failing that from the checkout root.
    const base = fs.existsSync(path.resolve(given)) || !fs.existsSync(path.join(root, given)) ? process.cwd() : root;
    const [target] = scopesFrom(root, base, [given]);
    const full = path.join(root, target);
    if (!fs.existsSync(full)) throw new UsageError(`--adopt takes a file or folder that exists; ${given} does not.`);
    const isDir = fs.statSync(full).isDirectory();
    const owner = rec.units.find((x) => x !== u && (isDir ? (x.dirs || []).includes(target) : x.files.includes(target)));
    if (owner) throw new UsageError(`${target} already belongs to unit ${owner.id}.`);
    if (isDir) { u.dirs ??= []; if (!u.dirs.includes(target)) u.dirs.push(target); }
    else if (!u.files.includes(target)) u.files.push(target);
  }
  if (u.state === "reshaped" && (!u.proof || !u.how)) throw new UsageError(`A reshaped unit needs --proof (${PROOFS.join(", ")}) and --how: what was run or checked.`);
  if (["left", "deferred", "out"].includes(u.state) && !u.how) throw new UsageError(`A unit marked ${u.state} needs --how: the reason.`);
  u.updated = today();
  save(folder, rec);
  console.log(`${u.id}: ${u.state}${u.proof ? `, proof ${u.proof}` : ""}.${rest ? ` ${rest} unchanged file(s) given the reason.` : ""}${(o.adopt || []).length ? ` Adopted ${o.adopt.join(", ")}.` : ""}`);
  return 0;
}

function decide(folder, o) {
  const text = o._.slice(2).join(" ").trim();
  if (!text) throw new UsageError("Give the decision as text.");
  const rec = load(folder);
  rec.decisions.push({ date: today(), text });
  save(folder, rec);
  console.log(`Decision ${rec.decisions.length} recorded.`);
  return 0;
}

function show(folder, o) {
  const u = find(load(folder), o._[2] || "");
  console.log(`${u.id}: ${u.state}${u.proof ? `, proof ${u.proof}` : ""}. ${fmt(u.codeLines)} lines of code, ${fmt(u.testLines)} of tests, ${u.lang || "mixed"}.`);
  if (u.how) console.log(`How: ${u.how}`);
  for (const f of u.found) console.log(`Found and kept: ${f}`);
  console.log("Files:");
  for (const f of u.files) console.log(`  ${f}${u.left[f] ? `   (left: ${u.left[f]})` : ""}`);
  return 0;
}

export function status(root, rec) {
  const changed = changedSince(root, rec.base);
  const now = inventory(root, { scopes: rec.scopes, untracked: true }).filter((f) => f.kind === "code" || f.kind === "test");
  const known = new Set(rec.units.flatMap((u) => u.files));
  const added = new Map();
  const unaccounted = [];
  for (const f of now) {
    if (known.has(f.path)) continue;
    const u = unitFor(f.path, rec.units);
    if (u) (added.get(u.id) || added.set(u.id, []).get(u.id)).push(f.path);
    else unaccounted.push(f.path);
  }
  const units = rec.units.map((u) => {
    const touched = [...u.files.filter((f) => changed.has(f)), ...(added.get(u.id) || [])];
    const problems = [];
    if (u.state === "reshaped" && !touched.length) problems.push("marked reshaped, but none of its files changed since the starting commit");
    if (["todo", "left", "deferred", "out"].includes(u.state) && touched.length) problems.push(`marked ${u.state}, but ${touched.length} of its files changed (${touched.slice(0, 3).join(", ")}${touched.length > 3 ? ", …" : ""})`);
    if (u.state === "doing") problems.push("still marked doing");
    // A squash or a rebase lands the same work under a new commit, so this is something to look at, not a failure:
    // work that never landed shows up above as a reshaped unit whose files did not change.
    const notes = [];
    if (u.commit && git(root, ["merge-base", "--is-ancestor", u.commit, "HEAD"], { allowFail: true }) === null) notes.push(`its recorded commit ${u.commit.slice(0, 10)} is not in this branch's history; if the work landed squashed or rebased, record the commit that landed (set --commit)`);
    const silent = u.state === "reshaped" ? u.files.filter((f) => !changed.has(f) && !u.left[f]) : [];
    return { id: u.id, state: u.state, proof: u.proof, lines: u.lines, touched: touched.length, problems, notes, unchangedWithoutReason: silent };
  });
  const by = (s) => units.filter((u) => u.state === s);
  const total = units.reduce((n, u) => n + u.lines, 0);
  const settled = units.filter((u) => ["reshaped", "left", "deferred", "out"].includes(u.state));
  return {
    tool: "record", base: rec.base, units: units.length, lines: total,
    states: Object.fromEntries(STATES.map((s) => [s, by(s).length])),
    settledShare: total ? +(settled.reduce((n, u) => n + u.lines, 0) / total).toFixed(2) : 0,
    proof: Object.fromEntries(PROOFS.map((p) => [p, by("reshaped").filter((u) => u.proof === p).length])),
    open: units.filter((u) => u.state === "todo" || u.state === "doing").map((u) => u.id),
    problems: units.filter((u) => u.problems.length).map((u) => ({ unit: u.id, problems: u.problems })),
    notes: units.filter((u) => u.notes.length).map((u) => ({ unit: u.id, notes: u.notes })),
    unchangedWithoutReason: units.filter((u) => u.unchangedWithoutReason.length).map((u) => ({ unit: u.id, files: u.unchangedWithoutReason })),
    unaccounted,
    stages: (rec.stages || []).map((s) => ({ id: s.id, state: s.state, title: s.title, how: s.how })),
  };
}

function renderStatus(s) {
  const out = [`record: ${s.units} units, ${fmt(s.lines)} lines, since ${s.base.slice(0, 10)}`];
  out.push(`  ${STATES.filter((k) => s.states[k]).map((k) => `${k} ${s.states[k]}`).join(" · ")}   (${Math.round(s.settledShare * 100)}% of lines have a verdict)`);
  if (s.states.reshaped) out.push(`  reshaped units by proof: ${PROOFS.filter((p) => s.proof[p]).map((p) => `${p} ${s.proof[p]}`).join(" · ") || "none entered"}`);
  if (s.stages.length) { out.push("", "Stages"); for (const g of s.stages) out.push(`  ${g.id.padEnd(8)} ${g.state.padEnd(8)} ${g.how || g.title}`); }
  if (s.open.length) { out.push("", `Not yet decided (${s.open.length})`); for (const id of s.open.slice(0, 20)) out.push(`  ${id}`); if (s.open.length > 20) out.push(`  and ${s.open.length - 20} more (--json lists all)`); }
  if (s.problems.length) { out.push("", `The record and Git disagree (${s.problems.length})`); for (const p of s.problems) for (const line of p.problems) out.push(`  ${p.unit}: ${line}`); }
  if (s.unaccounted.length) { out.push("", `Code files that belong to no unit (${s.unaccounted.length})`); for (const f of s.unaccounted.slice(0, 20)) out.push(`  ${f}`); if (s.unaccounted.length > 20) out.push(`  and ${s.unaccounted.length - 20} more (--json lists all)`); out.push("  Give each to the unit it belongs with: record.mjs set <folder> <unit> --adopt <file or folder>"); }
  const silent = s.unchangedWithoutReason.reduce((n, u) => n + u.files.length, 0);
  if (silent) { out.push("", `Files in reshaped units that did not change and have no reason recorded (${silent})`); for (const u of s.unchangedWithoutReason.slice(0, 12)) out.push(`  ${u.unit}: ${u.files.slice(0, 4).join(", ")}${u.files.length > 4 ? `, and ${u.files.length - 4} more` : ""}`); }
  if (s.notes.length) { out.push("", `Worth a look, and does not fail the check (${s.notes.length})`); for (const n of s.notes) for (const line of n.notes) out.push(`  ${n.unit}: ${line}`); }
  const waiting = s.stages.filter((g) => g.state === "todo");
  if (waiting.length) out.push("", `Stages not settled (${waiting.length}): ${waiting.map((g) => g.id).join(", ")}`, "  Do each, or stop it and say why and where it stands: record.mjs stage <folder> <stage> --state done|stopped --how <text>");
  if (!s.open.length && !s.problems.length && !s.unaccounted.length && !silent) out.push("", "Every unit has a verdict and the record agrees with Git.");
  const stopped = s.stages.filter((g) => g.state === "stopped");
  if (stopped.length && !waiting.length) out.push(`Stopped, not done: ${stopped.map((g) => g.id).join(", ")}. Say so in the report.`);
  return out.join("\n");
}

function main(argv) {
  const o = parseArgs(argv, SPEC);
  if (o.help) { console.log(USAGE); return 0; }
  const [command, folderArg] = o._;
  if (!["init", "set", "stage", "decide", "show", "status", "check"].includes(command || "") || !folderArg) throw new UsageError("Name a command and the record's folder.");
  // Resolve through symlinks so the folder and the checkout root are spelled the same way.
  let anchor = path.resolve(folderArg);
  const tail = [];
  while (!fs.existsSync(anchor) && path.dirname(anchor) !== anchor) { tail.unshift(path.basename(anchor)); anchor = path.dirname(anchor); }
  const folder = path.join(fs.realpathSync(anchor), ...tail);
  const root = repoRoot(fs.realpathSync(anchor));
  if (command === "init") return init(root, folder, o);
  if (command === "set") return set(root, folder, o);
  if (command === "stage") return stage(folder, o);
  if (command === "decide") return decide(folder, o);
  if (command === "show") return show(folder, o);
  const s = status(root, load(folder));
  console.log(o.json ? JSON.stringify(s, null, 1) : renderStatus(s));
  const open = s.open.length || s.problems.length || s.unaccounted.length || s.unchangedWithoutReason.length || s.stages.some((g) => g.state === "todo");
  return command === "check" && open ? 1 : 0;
}

if (invokedDirectly(import.meta.url)) {
  try { process.exitCode = main(process.argv.slice(2)); }
  catch (error) {
    if (!(error instanceof UsageError)) throw error;
    console.error(`${error.message}\n${USAGE}`);
    process.exitCode = 2;
  }
}
