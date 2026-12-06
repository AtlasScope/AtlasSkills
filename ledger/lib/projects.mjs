// Turns the git repositories on this computer into projects: scan the usual code folders, read each repository's
// origin remote from its git config (no git process per repo), keep one entry per host/owner/name, and let the user
// skip or rename before anything is sent.

import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { basename, isAbsolute, join, resolve } from "node:path";
import { normalizeRepo } from "./hook.mjs";

/** Folders people commonly keep code in, relative to home. Missing ones are skipped. */
export const CODE_FOLDERS = ["code", "Code", "src", "dev", "Developer", "projects", "Projects", "repos", "git", "GitHub", "github", "work", "workspace", "Documents/GitHub", "Sites"];

const SKIP_DIRS = new Set(["node_modules", "vendor", "dist", "build", "target", "Library", "Applications"]);

/** The url of [remote "origin"] in a git config file's text, else the first remote's. */
export function originFromConfig(text) {
  let current = null;
  const urls = new Map();
  for (const line of String(text ?? "").split(/\r?\n/)) {
    const section = line.match(/^\s*\[\s*remote\s+"([^"]+)"\s*\]/);
    if (section) {
      current = section[1];
      continue;
    }
    if (/^\s*\[/.test(line)) current = null;
    const url = current && line.match(/^\s*url\s*=\s*(.+?)\s*$/);
    if (url && !urls.has(current)) urls.set(current, url[1].replace(/^"(.*)"$/, "$1"));
  }
  return urls.get("origin") ?? urls.values().next().value ?? null;
}

/** The git config for a working tree: .git/config, or for a worktree or submodule the common git dir's config. */
function gitConfigText(dir) {
  const dotgit = join(dir, ".git");
  let gitdir = dotgit;
  try {
    if (statSync(dotgit).isFile()) {
      const target = readFileSync(dotgit, "utf8").match(/^gitdir:\s*(.+?)\s*$/m)?.[1];
      if (!target) return null;
      gitdir = isAbsolute(target) ? target : resolve(dir, target);
      const common = join(gitdir, "commondir");
      if (existsSync(common)) gitdir = resolve(gitdir, readFileSync(common, "utf8").trim());
    }
    return readFileSync(join(gitdir, "config"), "utf8");
  } catch {
    return null;
  }
}

/** Repositories under the given roots, up to `depth` folders down; a repository's own subfolders are not searched. */
export function scanRepos(roots, { depth = 3 } = {}) {
  const found = [];
  const seen = new Set();
  const walk = (dir, level) => {
    let real;
    try {
      real = resolve(dir);
      if (seen.has(real) || !statSync(real).isDirectory()) return;
    } catch {
      return;
    }
    seen.add(real);
    if (existsSync(join(real, ".git"))) {
      const remote = originFromConfig(gitConfigText(real));
      const repo = normalizeRepo(remote);
      if (repo) found.push({ path: real, repo });
      return;
    }
    if (level >= depth) return;
    let entries = [];
    try {
      entries = readdirSync(real, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (entry.isDirectory() && !entry.name.startsWith(".") && !SKIP_DIRS.has(entry.name)) walk(join(real, entry.name), level + 1);
    }
  };
  for (const root of roots) walk(root, 0);
  return found;
}

export const defaultRoots = (home = homedir()) => CODE_FOLDERS.map((folder) => join(home, folder));

/**
 * New projects to propose: one per repository that no existing project already holds. Clones and worktrees of the
 * same repository collapse into one. The name is the repository's name, or owner/name when two would share one.
 */
export function proposeProjects(scanned, existing = []) {
  const known = new Set(existing.flatMap((project) => (project.repos ?? []).map((repo) => normalizeRepo(`https://${repo}`) ?? repo)));
  const byRepo = new Map();
  for (const { path, repo } of scanned) {
    if (known.has(repo)) continue;
    if (!byRepo.has(repo)) byRepo.set(repo, { repo, paths: [] });
    byRepo.get(repo).paths.push(path);
  }
  const list = [...byRepo.values()].sort((a, b) => a.repo.localeCompare(b.repo));
  const short = (repo) => repo.split("/").at(-1);
  const count = new Map();
  for (const { repo } of list) count.set(short(repo), (count.get(short(repo)) ?? 0) + 1);
  const taken = new Set(existing.map((project) => String(project.name).toLowerCase()));
  for (const item of list) {
    const name = short(item.repo);
    const folderName = basename(item.paths[0]);
    // Prefer the folder's spelling when it is the same word (keeps "MyApp" rather than "myapp").
    const pretty = folderName.toLowerCase() === name ? folderName : name;
    item.name = count.get(name) > 1 || taken.has(name) ? item.repo.split("/").slice(-2).join("/") : pretty;
  }
  return list;
}

/**
 * Applies the user's answer to a numbered proposal (1-based). Enter keeps everything; "none" skips everything.
 * Otherwise comma-separated changes: "-2 -5" skips those, "3=Better name" renames one: "-2, 3=Better name".
 */
export function applyEdits(proposals, answer) {
  const text = String(answer ?? "").trim();
  if (!text) return proposals.map((item) => ({ ...item }));
  if (/^(none|no|n|skip)$/i.test(text)) return [];
  const skip = new Set();
  const rename = new Map();
  const index = (number) => {
    const i = Number(number) - 1;
    if (!(i in proposals)) throw new Error(`There is no number ${number} in the list.`);
    return i;
  };
  for (const part of text.split(",").map((chunk) => chunk.trim()).filter(Boolean)) {
    const named = part.match(/^(\d+)\s*=\s*(.+)$/);
    if (named) {
      rename.set(index(named[1]), named[2].trim().slice(0, 120));
      continue;
    }
    for (const word of part.split(/\s+/)) {
      if (!/^-\d+$/.test(word)) throw new Error(`"${word}" isn't a change. Use -2 to skip number 2, or 3=New name to rename number 3.`);
      skip.add(index(word.slice(1)));
    }
  }
  return proposals.flatMap((item, index) => (skip.has(index) ? [] : [{ ...item, name: rename.get(index) ?? item.name }]));
}
