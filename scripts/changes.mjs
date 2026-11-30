#!/usr/bin/env node
// The change fragment check, run by CI's `changes` check: a branch that
// changes the product (the extension's source in src/ or public/, or its
// manifest in wxt.config.ts) adds one change fragment under changes/, from
// which the release notes are made. Every fragment the branch adds or edits
// must be well formed, product change or not. The format is in
// changes/README.md and the decision log (ARC-2).

import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import { git, resolveBase } from "./git-base.mjs";

/** The extension's source and its manifest. */
const PRODUCT = /^(?:src\/|public\/|wxt\.config\.ts$)/;
/** changes/ARC-12-pin-with-cmd-d.md */
const FRAGMENT_NAME = /^changes\/[A-Z][A-Z0-9]*-\d+-[a-z0-9]+(?:-[a-z0-9]+)*\.md$/;
const FRONT_MATTER = /^---\n((?:.*\n)*?)---\n/;
export const TYPES = ["added", "changed", "fixed", "removed", "security"];

export const isProductChange = (path) => PRODUCT.test(path);

export const isFragment = (path) =>
  /^changes\/[^/]+\.md$/.test(path) && path !== "changes/README.md";

/** The problems of the fragment `path` with the text `text`; none when it is well formed. */
export const checkFragment = (path, text) => {
  const problems = [];
  if (!FRAGMENT_NAME.test(path)) {
    problems.push(
      `${path}: name it changes/ARC-<number>-<slug>.md, after its ticket, with a lowercase slug`,
    );
  }
  const front = text.match(FRONT_MATTER);
  if (!front) {
    problems.push(`${path}: it starts with a front matter: ---, type: <type>, ---`);
    return problems;
  }
  const type = front[1].match(/^type:\s*(\S+)\s*$/m)?.[1];
  if (!TYPES.includes(type)) {
    problems.push(`${path}: type must be one of ${TYPES.join(", ")}`);
  }
  if (text.slice(front[0].length).trim() === "") {
    problems.push(`${path}: no text after the front matter; say what changed for the user`);
  }
  return problems;
};

/**
 * The problems of a branch that changes `paths`; `read(path)` returns a
 * fragment's text, or null when the branch deleted it.
 */
export const checkChanges = (paths, read) => {
  const fragments = paths
    .filter(isFragment)
    .map((path) => [path, read(path)])
    .filter(([, text]) => text !== null);
  const problems = fragments.flatMap(([path, text]) => checkFragment(path, text));
  const product = paths.filter(isProductChange);
  if (product.length > 0 && fragments.length === 0) {
    problems.push(
      `the branch changes the extension (${product.join(", ")}) but adds no change fragment under changes/; see changes/README.md`,
    );
  }
  return problems;
};

const main = () => {
  const { values } = parseArgs({ options: { base: { type: "string" } } });
  let base, mergeBase;
  try {
    ({ base, mergeBase } = resolveBase(values.base));
  } catch (error) {
    console.error(`changes: ${error.message}`);
    process.exit(1);
  }
  const lines = (output) => output.split("\n").filter(Boolean);
  const paths = [
    ...lines(git(["diff", "--name-only", "--no-renames", mergeBase, "--"])),
    ...lines(git(["ls-files", "--others", "--exclude-standard"])),
  ];
  const read = (path) => (existsSync(path) ? readFileSync(path, "utf8") : null);
  const problems = checkChanges(paths, read);
  if (problems.length > 0) {
    console.error(`changes: against ${base}:`);
    for (const problem of problems) console.error(`  ${problem}`);
    process.exit(1);
  }
  console.log(`changes: the change fragments against ${base} are in order`);
};

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
