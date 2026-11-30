// Tests of the alpha plan (ARC-8): a push to main makes an alpha only when it
// changes the product since the last alpha, and then names the next tag.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { lastAlphaTag, planAlpha } from "./plan.mjs";

const PLAN = join(dirname(fileURLToPath(import.meta.url)), "plan.mjs");

test("a change to the product makes the next alpha", () => {
  assert.deepEqual(
    planAlpha({ base: "0.1.0", tags: ["v0.1.0-alpha.2"], changedPaths: ["src/core/index.ts", "README.md"] }),
    {
      release: true,
      tag: "v0.1.0-alpha.3",
      version: "0.1.0.3",
      versionName: "0.1.0-alpha.3",
    },
  );
});

test("a change to public/ or wxt.config.ts makes an alpha too", () => {
  assert.equal(planAlpha({ base: "0.1.0", tags: [], changedPaths: ["public/icon.svg"] }).release, true);
  assert.equal(planAlpha({ base: "0.1.0", tags: [], changedPaths: ["wxt.config.ts"] }).release, true);
});

test("a change to no product file makes no alpha", () => {
  const paths = ["site/index.html", "tests/core/core.test.ts", "changes/ARC-9-x.md", "factory/CONFIG.md", "package.json"];
  assert.deepEqual(planAlpha({ base: "0.1.0", tags: [], changedPaths: paths }), { release: false });
  assert.deepEqual(planAlpha({ base: "0.1.0", tags: [], changedPaths: [] }), { release: false });
});

test("the last alpha is the highest alpha tag by version, then by number", () => {
  assert.equal(lastAlphaTag([]), null);
  assert.equal(
    lastAlphaTag(["v0.1.0-alpha.9", "v0.1.0-alpha.10", "v0.2.0-beta.1", "v0.1.1", "x"]),
    "v0.1.0-alpha.10",
  );
  assert.equal(lastAlphaTag(["v0.10.0-alpha.1", "v0.9.0-alpha.7"]), "v0.10.0-alpha.1");
});

/** A git repository in a temporary folder, with `files` committed. */
const repository = () => {
  const dir = mkdtempSync(join(tmpdir(), "arc-plan-"));
  const git = (...args) => execFileSync("git", args, { cwd: dir, encoding: "utf8" });
  git("init", "--quiet", "--initial-branch=main");
  git("config", "user.email", "test@example.com");
  git("config", "user.name", "Test");
  const commit = (files) => {
    for (const [path, text] of Object.entries(files)) {
      mkdirSync(dirname(join(dir, path)), { recursive: true });
      writeFileSync(join(dir, path), text);
    }
    git("add", "-A");
    git("commit", "--quiet", "-m", "change");
  };
  const plan = () => execFileSync("node", [PLAN], { cwd: dir, encoding: "utf8" });
  return { dir, git, commit, plan };
};

test("the command plans from the changes since the last alpha tag, as GitHub output lines", () => {
  const repo = repository();
  try {
    repo.commit({ "package.json": '{ "version": "0.1.0" }', "src/a.ts": "1" });
    assert.equal(
      repo.plan(),
      "release=true\ntag=v0.1.0-alpha.1\nversion=0.1.0.1\nversion-name=0.1.0-alpha.1\n",
    );
    repo.git("tag", "v0.1.0-alpha.1");
    repo.commit({ "site/index.html": "<!doctype html>" });
    assert.equal(repo.plan(), "release=false\n");
    repo.commit({ "src/a.ts": "2" });
    assert.match(repo.plan(), /^release=true\ntag=v0\.1\.0-alpha\.2\n/);
  } finally {
    rmSync(repo.dir, { recursive: true, force: true });
  }
});
