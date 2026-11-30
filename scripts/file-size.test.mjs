// Tests of repo:file-size (scripts/file-size.mjs): no code or test file grows
// past the line limit that factory/CONFIG.md sets ("Largest code or test file").
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import {
  checkFileSizes,
  isCodeFile,
  readLimit,
} from "./file-size.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const SCRIPT = join(root, "scripts/file-size.mjs");

/** A temporary folder holding `files` ({ name: text }). */
const folder = (t, files) => {
  const dir = mkdtempSync(join(tmpdir(), "file-size-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  for (const [name, text] of Object.entries(files)) {
    writeFileSync(join(dir, name), text);
  }
  return dir;
};

/** `count` lines of text, each ending in a newline. */
const lines = (count) => "x\n".repeat(count);

test("the limit is the one CONFIG.md names: 700 lines", () => {
  assert.equal(readLimit(), 700);
});

test("the limit is read from CONFIG.md's row, not hard-coded", () => {
  const config = "| Largest code or test file | 120 lines. pm checks it |\n";
  assert.equal(readLimit(config), 120);
  assert.throws(() => readLimit("| Owner | Carsten |\n"), /Largest code or test file/);
});

test("code and test files are TypeScript, JavaScript and Svelte files", () => {
  for (const path of [
    "src/core/core.ts",
    "src/entrypoints/sidepanel/App.svelte",
    "scripts/decisions.mjs",
    "eslint.config.js",
    "tests/core/core.test.ts",
    "src/a.tsx",
    "src/a.cjs",
    "src/a.mts",
  ]) {
    assert.equal(isCodeFile(path), true, path);
  }
  for (const path of [
    "factory/GENESIS.md",
    "pnpm-lock.yaml",
    "package.json",
    "site/index.html",
    "site/style.css",
    "src/entrypoints/sidepanel/index.html",
  ]) {
    assert.equal(isCodeFile(path), false, path);
  }
});

test("a file at the limit passes, one line over fails and is named", (t) => {
  const dir = folder(t, {
    "at.ts": lines(700),
    "over.ts": lines(701),
    "notes.md": lines(5000),
  });
  const problems = checkFileSizes(["at.ts", "over.ts", "notes.md"], 700, dir);
  assert.deepEqual(problems, ["over.ts: 701 lines, the limit is 700"]);
});

test("a last line without a newline still counts", (t) => {
  const dir = folder(t, { "a.ts": `${lines(700)}x` });
  assert.deepEqual(checkFileSizes(["a.ts"], 700, dir), [
    "a.ts: 701 lines, the limit is 700",
  ]);
});

test("the repository passes its own check", () => {
  const result = spawnSync(process.execPath, [SCRIPT], {
    cwd: root,
    encoding: "utf8",
  });
  assert.equal(result.status, 0, result.stderr);
});
