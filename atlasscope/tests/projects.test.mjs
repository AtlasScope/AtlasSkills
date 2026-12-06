// Repositories into projects: find them, collapse copies, skip what's already a project, apply the user's edits.
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { applyEdits, originFromConfig, proposeProjects, scanRepos } from "../lib/projects.mjs";

const config = (url) => `[core]\n\tbare = false\n[remote "upstream"]\n\turl = https://github.com/up/x.git\n[remote "origin"]\n\turl = ${url}\n\tfetch = +refs/heads/*:refs/remotes/origin/*\n`;

test("origin comes from the git config, else the first remote", () => {
  assert.equal(originFromConfig(config("git@github.com:me/app.git")), "git@github.com:me/app.git");
  assert.equal(originFromConfig('[remote "fork"]\n  url = "https://github.com/me/f"\n'), "https://github.com/me/f");
  assert.equal(originFromConfig("[core]\n"), null);
});

test("scanning finds repositories, worktrees and nested ones, and stops inside a repository", () => {
  const root = mkdtempSync(join(tmpdir(), "atlasscope-scan-"));
  try {
    const repo = (path, url) => {
      mkdirSync(join(root, path, ".git"), { recursive: true });
      writeFileSync(join(root, path, ".git", "config"), config(url));
    };
    repo("App", "https://tok@github.com/Me/App.git");
    repo("clients/app-copy", "git@github.com:me/app.git");
    repo("org/team/tool", "https://github.com/org/tool");
    repo("App/packages/inner", "https://github.com/me/inner"); // inside a repository: not searched
    repo("node_modules/dep", "https://github.com/x/dep");
    repo("local-only", "/srv/git/local.git");
    // A worktree: .git is a file that points at the main repository's worktrees folder.
    mkdirSync(join(root, "App", ".git", "worktrees", "wt"), { recursive: true });
    writeFileSync(join(root, "App", ".git", "worktrees", "wt", "commondir"), "../..\n");
    mkdirSync(join(root, "wt"));
    writeFileSync(join(root, "wt", ".git"), `gitdir: ${join(root, "App", ".git", "worktrees", "wt")}\n`);

    const found = scanRepos([root, join(root, "missing")]).map(({ path, repo }) => [path.slice(root.length + 1), repo]).sort();
    assert.deepEqual(found, [["App", "github.com/me/app"], ["clients/app-copy", "github.com/me/app"], ["org/team/tool", "github.com/org/tool"], ["wt", "github.com/me/app"]]);

    const proposals = proposeProjects(scanRepos([root]), [{ id: "p1", name: "tool", repos: ["github.com/org/tool"] }]);
    assert.deepEqual(proposals.map(({ name, repo, paths }) => [name, repo, paths.length]), [["App", "github.com/me/app", 3]]);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("names that would clash become owner/name", () => {
  const proposals = proposeProjects([{ path: "/a/app", repo: "github.com/me/app" }, { path: "/b/app", repo: "github.com/fork/app" }, { path: "/c/site", repo: "github.com/me/site" }], [{ name: "Site", repos: [] }]);
  assert.deepEqual(proposals.map((item) => item.name), ["fork/app", "me/app", "me/site"]);
});

test("the user's edits skip and rename", () => {
  const list = ["a", "b", "c", "d"].map((name) => ({ name, repo: `github.com/me/${name}` }));
  assert.deepEqual(applyEdits(list, "").map((item) => item.name), ["a", "b", "c", "d"]);
  assert.deepEqual(applyEdits(list, "none"), []);
  assert.deepEqual(applyEdits(list, "-2 -4, 3=Client Portal 2").map((item) => item.name), ["a", "Client Portal 2"]);
  assert.deepEqual(applyEdits(list, "1 = One, 2=Two").map((item) => item.name), ["One", "Two", "c", "d"]);
  assert.throws(() => applyEdits(list, "-9"), /no number 9/);
  assert.throws(() => applyEdits(list, "2"), /isn't a change/);
});
