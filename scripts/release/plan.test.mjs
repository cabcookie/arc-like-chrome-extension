// Tests of the alpha plan (ARC-8, ARC-65): a run on main makes an alpha only
// when the product changed since the last alpha and the alpha budget allows
// one, and then names the next tag.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { ALPHA_INTERVAL_MINUTES, lastAlphaTag, planAlpha } from "./plan.mjs";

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

test("alphas keep 90 minutes apart, so at most 16 a day use addons.mozilla.org's 24 submissions", () => {
  assert.equal(ALPHA_INTERVAL_MINUTES, 90);
  assert.equal(Math.ceil((24 * 60) / ALPHA_INTERVAL_MINUTES), 16);
});

const change = { base: "0.1.0", tags: ["v0.1.0-alpha.2"], changedPaths: ["src/a.ts"] };
const at = (time) => new Date(`2026-12-01T${time}:00Z`);

test("a product change within 90 minutes of the last alpha waits until they have passed", () => {
  assert.deepEqual(planAlpha({ ...change, lastAlphaAt: at("10:00"), now: at("11:00") }), {
    release: false,
    waitUntil: "2026-12-01T11:30:00.000Z",
    reason: "budget",
  });
  assert.equal(planAlpha({ ...change, lastAlphaAt: at("10:00"), now: at("11:30") }).release, true);
  assert.equal(planAlpha({ ...change, lastAlphaAt: at("08:00"), now: at("11:00") }).tag, "v0.1.0-alpha.3");
});

test("after a throttled signing, the next alpha waits until addons.mozilla.org accepts it again", () => {
  assert.deepEqual(
    planAlpha({ ...change, lastAlphaAt: at("08:00"), throttledUntil: at("13:05"), now: at("11:00") }),
    { release: false, waitUntil: "2026-12-01T13:05:00.000Z", reason: "throttled" },
  );
  assert.equal(
    planAlpha({ ...change, lastAlphaAt: at("08:00"), throttledUntil: at("10:59"), now: at("11:00") }).release,
    true,
  );
});

test("without a product change there is nothing to wait for", () => {
  assert.deepEqual(
    planAlpha({ ...change, changedPaths: ["docs/releases.md"], lastAlphaAt: at("10:59"), now: at("11:00") }),
    { release: false },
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

test("the command waits 90 minutes after the time the last alpha's release was published", () => {
  const repo = repository();
  try {
    repo.commit({ "package.json": '{ "version": "0.1.0" }', "src/a.ts": "1" });
    repo.git("tag", "v0.1.0-alpha.1");
    repo.commit({ "src/a.ts": "2" });
    const published = new Date(Date.now() - 30 * 60_000);
    repo.publish(published);
    const until = new Date(published.getTime() + 90 * 60_000).toISOString();
    assert.equal(repo.plan(), `release=false\nwait-until=${until}\n`);
    assert.equal(repo.calls(), "release view v0.1.0-alpha.1 --json publishedAt --jq .publishedAt\n");
  } finally {
    rmSync(repo.dir, { recursive: true, force: true });
  }
});

test("the command waits until the time a throttled signing wrote to the throttle file", () => {
  const repo = repository();
  try {
    repo.commit({ "package.json": '{ "version": "0.1.0" }', "src/a.ts": "1" });
    const until = new Date(Date.now() + 5 * 3_600_000).toISOString();
    writeFileSync(join(repo.dir, "throttle.json"), JSON.stringify({ until }));
    assert.equal(repo.plan("--throttle-file", "throttle.json"), `release=false\nwait-until=${until}\n`);
    assert.match(repo.plan("--throttle-file", "missing.json"), /^release=true\n/);
  } finally {
    rmSync(repo.dir, { recursive: true, force: true });
  }
});
