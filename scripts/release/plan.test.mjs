// Tests of the alpha plan (ARC-8, ARC-66): a run on main makes an alpha
// whenever the product changed since the last alpha, and names the next tag.
// The alpha is unsigned, so no budget or throttle holds it back.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import * as plan from "./plan.mjs";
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

test("the plan keeps no alpha budget: a product change makes an alpha right after the last one", () => {
  assert.equal(plan.ALPHA_INTERVAL_MINUTES, undefined);
  assert.deepEqual(
    planAlpha({ base: "0.1.0", tags: ["v0.1.0-alpha.2"], changedPaths: ["src/a.ts"], lastAlphaAt: new Date(), throttledUntil: new Date(Date.now() + 3_600_000) }),
    { release: true, tag: "v0.1.0-alpha.3", version: "0.1.0.3", versionName: "0.1.0-alpha.3" },
  );
});

/**
 * A git repository in a temporary folder, with `files` committed, and a
 * stand-in for `gh release view` that answers that every release was
 * published at `published` (set with `publish`).
 */
const repository = () => {
  const dir = mkdtempSync(join(tmpdir(), "arc-plan-"));
  const bin = join(dir, ".bin");
  mkdirSync(bin);
  const publish = (time) =>
    writeFileSync(join(bin, "gh"), `#!/bin/sh\necho "$*" >> "${bin}/calls"\necho ${time.toISOString()}\n`, { mode: 0o755 });
  publish(new Date(Date.now() - 24 * 3_600_000));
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
  const plan = (...args) =>
    execFileSync("node", [PLAN, ...args], {
      cwd: dir,
      encoding: "utf8",
      env: { ...process.env, PATH: `${bin}:${process.env.PATH}` },
    });
  const calls = () => readFileSync(join(bin, "calls"), "utf8");
  return { dir, git, commit, plan, publish, calls };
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

test("the command plans from git alone, without asking GitHub when the last alpha was published", () => {
  const repo = repository();
  try {
    repo.commit({ "package.json": '{ "version": "0.1.0" }', "src/a.ts": "1" });
    repo.git("tag", "v0.1.0-alpha.1");
    repo.commit({ "src/a.ts": "2" });
    repo.publish(new Date());
    assert.match(repo.plan(), /^release=true\ntag=v0\.1\.0-alpha\.2\n/);
    assert.equal(existsSync(join(repo.dir, ".bin", "calls")), false);
  } finally {
    rmSync(repo.dir, { recursive: true, force: true });
  }
});
