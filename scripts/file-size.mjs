#!/usr/bin/env node
// repo:file-size, a step of `pnpm gates`: no code or test file grows past the
// line limit in factory/CONFIG.md ("Largest code or test file"). A file that
// would is split along its concerns instead (FACTORY.md, "Small files, one
// concern each"). It checks every file git tracks or would add, so a new
// file fails before it is committed.

import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const CONFIG = join(ROOT, "factory", "CONFIG.md");

/** Code and test files: TypeScript, JavaScript and Svelte. */
const CODE = /\.(?:[cm]?[jt]sx?|svelte)$/;

/** The limit from CONFIG.md's row `| Largest code or test file | 700 lines… |`. */
export const readLimit = (config = readFileSync(CONFIG, "utf8")) => {
  const row = config.match(/^\|\s*Largest code or test file\s*\|\s*(\d+) lines\b/m);
  if (!row) {
    throw new Error(
      "factory/CONFIG.md has no row 'Largest code or test file | <n> lines'",
    );
  }
  return Number(row[1]);
};

export const isCodeFile = (path) => CODE.test(path);

/** Lines in `text`; a last line without a newline counts too. */
const countLines = (text) =>
  text === "" ? 0 : text.split("\n").length - (text.endsWith("\n") ? 1 : 0);

/** One message per code file in `paths` (relative to `dir`) over `limit`. */
export const checkFileSizes = (paths, limit, dir = ROOT) =>
  paths
    .filter(isCodeFile)
    .map((path) => [path, countLines(readFileSync(join(dir, path), "utf8"))])
    .filter(([, count]) => count > limit)
    .map(([path, count]) => `${path}: ${count} lines, the limit is ${limit}`);

/** Files git tracks, plus new ones it does not ignore; deleted ones left out. */
const repositoryFiles = () =>
  execFileSync(
    "git",
    ["ls-files", "--cached", "--others", "--exclude-standard", "-z"],
    { cwd: ROOT, encoding: "utf8" },
  )
    .split("\0")
    .filter((path) => path && existsSync(join(ROOT, path)));

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const limit = readLimit();
  const problems = checkFileSizes(repositoryFiles(), limit);
  if (problems.length > 0) {
    console.error(
      `repo:file-size: ${problems.length} file(s) over ${limit} lines; split each along its concerns:`,
    );
    for (const problem of problems) console.error(`  ${problem}`);
    process.exit(1);
  }
}
