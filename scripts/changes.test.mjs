// Tests of the change-fragment check (scripts/changes.mjs), run by CI's
// `changes` check: a product-changing branch adds one fragment under changes/,
// from which the release notes are made (GENESIS.md, "Releases and website").
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import {
  checkChanges,
  checkFragment,
  isFragment,
  isProductChange,
} from "./changes.mjs";

const SCRIPT = join(dirname(fileURLToPath(import.meta.url)), "changes.mjs");

const FRAGMENT = "---\ntype: added\n---\n\nThe sidebar lists the Space's bookmarks.\n";

test("the extension's source and manifest are product changes; tooling, tests and docs are not", () => {
  for (const path of [
    "src/core/core.ts",
    "src/entrypoints/sidepanel/App.svelte",
    "public/icon.png",
    "wxt.config.ts",
  ]) {
    assert.equal(isProductChange(path), true, path);
  }
  for (const path of [
    "tests/core/core.test.ts",
    "scripts/decisions.mjs",
    "factory/CONFIG.md",
    "site/index.html",
    "package.json",
    ".github/workflows/ci.yml",
    "changes/ARC-9-spaces.md",
  ]) {
    assert.equal(isProductChange(path), false, path);
  }
});

test("a fragment is a Markdown file directly in changes/, other than its README", () => {
  assert.equal(isFragment("changes/ARC-9-spaces.md"), true);
  assert.equal(isFragment("changes/README.md"), false);
  assert.equal(isFragment("changes/ARC-9/spaces.md"), false);
  assert.equal(isFragment("docs/ARC-9-spaces.md"), false);
});

test("a well-formed fragment passes, for every type", () => {
  for (const type of ["added", "changed", "fixed", "removed", "security"]) {
    const text = FRAGMENT.replace("added", type);
    assert.deepEqual(checkFragment("changes/ARC-9-spaces.md", text), [], type);
  }
});

test("a fragment is named after its ticket", () => {
  for (const name of ["changes/spaces.md", "changes/arc-9-spaces.md", "changes/ARC-9.md", "changes/ARC-9-Spaces.md"]) {
    assert.match(checkFragment(name, FRAGMENT).join("\n"), /changes\/ARC-<number>-<slug>\.md/, name);
  }
});

test("a fragment needs a known type and a text", () => {
  assert.match(
    checkFragment("changes/ARC-9-a.md", FRAGMENT.replace("added", "improved")).join("\n"),
    /type must be one of added, changed, fixed, removed, security/,
  );
  assert.match(
    checkFragment("changes/ARC-9-a.md", "The sidebar lists bookmarks.\n").join("\n"),
    /starts with a front matter/,
  );
  assert.match(
    checkFragment("changes/ARC-9-a.md", "---\ntype: added\n---\n\n").join("\n"),
    /no text/,
  );
});

test("a product change without a fragment fails; with one it passes", () => {
  const read = () => FRAGMENT;
  assert.match(
    checkChanges(["src/core/core.ts"], read).join("\n"),
    /changes the extension .*src\/core\/core\.ts.* but adds no change fragment/s,
  );
  assert.deepEqual(checkChanges(["src/core/core.ts", "changes/ARC-9-a.md"], read), []);
});

test("a branch that changes no product needs no fragment, but a fragment it adds is checked", () => {
  assert.deepEqual(checkChanges(["scripts/a.mjs", "tests/a.test.ts"], () => ""), []);
  assert.match(
    checkChanges(["changes/ARC-9-a.md"], () => "no front matter\n").join("\n"),
    /changes\/ARC-9-a\.md: .*front matter/,
  );
});

/** Runs the check in a git repository whose branch `work` makes `files` on top of `main`. */
const runOnBranch = (t, files, { commit = true } = {}) => {
  const dir = mkdtempSync(join(tmpdir(), "changes-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const git = (...args) =>
    execFileSync("git", ["-c", "user.name=A", "-c", "user.email=a@example.com", ...args], { cwd: dir });
  git("init", "--quiet", "--initial-branch=main");
  writeFileSync(join(dir, "README.md"), "base\n");
  git("add", "--all");
  git("commit", "--quiet", "--message", "base");
  git("switch", "--quiet", "--create", "work");
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), text);
  }
  if (commit) {
    git("add", "--all");
    git("commit", "--quiet", "--message", "ARC-9: work");
  }
  return spawnSync(process.execPath, [SCRIPT, "--base", "main"], { cwd: dir, encoding: "utf8" });
};

test("the command fails a product-changing branch without a fragment", (t) => {
  const result = runOnBranch(t, { "src/core.ts": "export {};\n" });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /src\/core\.ts/);
});

test("the command passes a product-changing branch with a fragment, uncommitted too", (t) => {
  const files = { "src/core.ts": "export {};\n", "changes/ARC-9-core.md": FRAGMENT };
  assert.equal(runOnBranch(t, files).status, 0);
  assert.equal(runOnBranch(t, files, { commit: false }).status, 0);
});
