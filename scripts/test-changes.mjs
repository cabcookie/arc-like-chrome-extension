#!/usr/bin/env node
// repo:test-changes, a step of `pnpm gates` and of CI's `changes` check: a
// branch that removes a test, skips one, removes an assertion or changes an
// expected value must say why, in a `Test-change: <reason>` trailer on one of
// its commits (FACTORY.md, "Say why a test gets weaker"). It compares the
// working tree with the merge base of the branch and `--base` (default
// origin/main, else main), so uncommitted changes count too, and prints every
// flagged change and every reason, for pm to read in review.

import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

/** Files under a tests/ folder, and every *.test.* or *.spec.* script. */
const TEST_FILE = /(?:^|\/)tests\/|\.(?:test|spec)\.[cm]?[jt]sx?$/;
/** `it(`, `test(`, `describe(`, `suite(`, with modifiers such as `it.each(`. */
const TEST_DECL = /(?<![.\w$])(?:it|test|describe|suite)(?:\.\w+)*\s*\(/;
/** The name a test declaration gives, as a string literal. */
const TEST_NAME = /(?<![.\w$])(?:it|test|describe|suite)(?:\.\w+)*\s*\(\s*(["'`])((?:\\.|(?!\1).)*)\1/;
/** `expect(` and `assert(`, `assert.equal(` and the like. */
const ASSERTION = /(?<![.\w$])(?:expect|assert)(?:\.\w+)*\s*\(/;
/** Ways of skipping a test in Vitest and node:test. */
const SKIP = new RegExp(
  [
    /(?<![.\w$])(?:it|test|describe|suite)(?:\.\w+)*\.(?:skip|todo|only|skipIf|runIf)\b/,
    /(?<![.\w$])x(?:it|test|describe)\s*\(/,
    /(?<![.\w$])(?:skip|todo)\s*:\s*(?!false\b|undefined\b)/,
    /(?<![.\w$])only\s*:\s*true\b/,
    /(?<![.\w$])t\.(?:skip|todo)\s*\(/,
  ]
    .map((pattern) => pattern.source)
    .join("|"),
);

const REMOVES_TEST = "removes a test";
const SKIPS_TEST = "skips a test";
const WEAKENS_ASSERTION = "removes an assertion or changes an expected value";

export const isTestFile = (path) => TEST_FILE.test(path);

const git = (args) =>
  execFileSync("git", args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });

/** Parses `git diff -U0` output into removed and added lines with paths and line numbers. */
export const parseDiff = (diff) => {
  const removed = [];
  const added = [];
  let oldPath = null;
  let newPath = null;
  let oldLine = 0;
  let newLine = 0;
  for (const line of diff.split("\n")) {
    if (line.startsWith("diff --git ")) {
      oldPath = newPath = null;
    } else if (line.startsWith("--- ")) {
      oldPath = line === "--- /dev/null" ? null : line.slice(6);
    } else if (line.startsWith("+++ ")) {
      newPath = line === "+++ /dev/null" ? null : line.slice(6);
    } else if (line.startsWith("@@ ")) {
      const hunk = line.match(/^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@/);
      oldLine = Number(hunk[1]);
      newLine = Number(hunk[2]);
    } else if (line.startsWith("-") && oldPath) {
      removed.push({ path: oldPath, line: oldLine++, text: line.slice(1) });
    } else if (line.startsWith("+") && newPath) {
      added.push({ path: newPath, line: newLine++, text: line.slice(1) });
    }
  }
  return { removed, added };
};

/** A line with the text of its string literals left out: `it("a")` reads `it("")`. */
const code = (text) => text.replace(/(["'`])(?:\\.|(?!\1).)*\1/g, '""');

/** How far a line's code opens parentheses. */
const parenDepth = (text) => {
  const line = code(text);
  return (line.match(/\(/g) ?? []).length - (line.match(/\)/g) ?? []).length;
};

/** The 1-based numbers of the lines that belong to an assertion in `text`. */
export const assertionLines = (text) => {
  const lines = text.split("\n");
  const inside = new Set();
  for (let i = 0; i < lines.length; i++) {
    const line = code(lines[i]);
    const start = line.search(ASSERTION);
    if (start === -1) continue;
    let depth = parenDepth(line.slice(start));
    inside.add(i + 1);
    // Until its parentheses close, then through chained `.toBe(…)` lines.
    while (
      i + 1 < lines.length &&
      (depth > 0 || lines[i + 1].trim().startsWith("."))
    ) {
      i++;
      depth += parenDepth(lines[i]);
      inside.add(i + 1);
    }
  }
  return inside;
};

/** A bag of strings: `take` removes one copy and says whether there was one. */
const bag = (items) => {
  const counts = new Map();
  for (const item of items) counts.set(item, (counts.get(item) ?? 0) + 1);
  return {
    take(item) {
      const count = counts.get(item) ?? 0;
      if (count > 0) counts.set(item, count - 1);
      return count > 0;
    },
  };
};

/** A test's name, or its whole line when it has no literal name. */
const testKey = (text) => text.match(TEST_NAME)?.[2] ?? text.trim();

/**
 * Every change in `diff` that weakens a test: { path, line, kind, text }.
 * `readOld(path)` returns a file's text at the base, to find multi-line
 * assertions. Code that moves (a test to another file, a line within its
 * file) is no weakening.
 */
export const findTestChanges = (diff, readOld) => {
  const { removed, added } = parseDiff(diff);
  const inTests = (lines) => lines.filter(({ path }) => isTestFile(path));
  const removedTests = inTests(removed);
  const addedTests = inTests(added);
  const addedNames = bag(
    addedTests.filter(({ text }) => TEST_DECL.test(code(text))).map(({ text }) => testKey(text)),
  );
  const addedLines = bag(addedTests.map(({ text }) => text.trim()));
  const removedLines = bag(removedTests.map(({ text }) => text.trim()));
  const spans = new Map();
  const inAssertion = ({ path, line }) => {
    if (!spans.has(path)) spans.set(path, assertionLines(readOld(path)));
    return spans.get(path).has(line);
  };

  const changes = [];
  for (const entry of removedTests) {
    if (TEST_DECL.test(code(entry.text))) {
      if (!addedNames.take(testKey(entry.text))) {
        changes.push({ ...entry, kind: REMOVES_TEST });
      }
    } else if (inAssertion(entry) && !addedLines.take(entry.text.trim())) {
      changes.push({ ...entry, kind: WEAKENS_ASSERTION });
    }
  }
  for (const entry of addedTests) {
    if (SKIP.test(code(entry.text)) && !removedLines.take(entry.text.trim())) {
      changes.push({ ...entry, kind: SKIPS_TEST });
    }
  }
  return changes;
};

/** Reads `<commit>\t<reason>\x1f<reason>…` lines; empty reasons are none. */
export const parseReasons = (log) =>
  log.split("\n").flatMap((line) => {
    const tab = line.indexOf("\t");
    if (tab === -1) return [];
    const commit = line.slice(0, tab);
    return line
      .slice(tab + 1)
      .split("\x1f")
      .map((reason) => reason.trim())
      .filter(Boolean)
      .map((reason) => ({ commit, reason }));
  });

const exists = (ref) => {
  try {
    git(["rev-parse", "--verify", "--quiet", `${ref}^{commit}`]);
    return true;
  } catch {
    return false;
  }
};

const fail = (message) => {
  console.error(`repo:test-changes: ${message}`);
  process.exit(1);
};

const describe = ({ path, line, kind, text }) =>
  `  ${path}:${line}: ${kind}: ${text.trim()}`;

const main = () => {
  const { values } = parseArgs({ options: { base: { type: "string" } } });
  const base = values.base ?? ["origin/main", "main"].find(exists);
  if (!base || !exists(base)) {
    fail(
      `cannot find the base "${base ?? "origin/main"}" to compare with; run \`git fetch origin main\` (in CI: check out with fetch-depth 0)`,
    );
  }
  let mergeBase;
  try {
    mergeBase = git(["merge-base", base, "HEAD"]).trim();
  } catch {
    fail(`no common history with "${base}"; run \`git fetch --unshallow\` or \`git fetch origin main\``);
  }
  const diff = git(["diff", "-M", "-U0", "--no-color", "--no-ext-diff", mergeBase, "--"]);
  const changes = findTestChanges(diff, (path) => git(["show", `${mergeBase}:${path}`]));
  if (changes.length === 0) {
    console.log(`repo:test-changes: no test removed, skipped or weakened against ${base}`);
    return;
  }
  const reasons = parseReasons(
    git([
      "log",
      "--format=%h%x09%(trailers:key=Test-change,valueonly,unfold,separator=%x1f)",
      `${mergeBase}..HEAD`,
    ]),
  );
  const list = changes.map(describe).join("\n");
  if (reasons.length === 0) {
    fail(
      `${changes.length} change(s) against ${base} weaken the tests:\n${list}\n` +
        "Say why in a `Test-change: <reason>` trailer on one of the branch's commits,\n" +
        "in the last paragraph of its message, next to Co-Authored-By and the other trailers.",
    );
  }
  console.log(
    `repo:test-changes: ${changes.length} change(s) against ${base} weaken the tests:\n${list}\n` +
      `The branch says why:\n${reasons.map(({ commit, reason }) => `  ${commit}: ${reason}`).join("\n")}`,
  );
};

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
