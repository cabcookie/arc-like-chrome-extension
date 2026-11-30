// The base a branch is compared with, for repo:test-changes and the change
// fragment check: `--base` when given (CI passes the PR's base), else
// origin/main, else main. Both compare with the merge base, so commits that
// reached main after the branch started do not count as the branch's own.

import { execFileSync } from "node:child_process";

/** Runs git in the current directory and returns its output. */
export const git = (args) =>
  execFileSync("git", args, {
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
    stdio: ["ignore", "pipe", "pipe"],
  });

const exists = (ref) => {
  try {
    git(["rev-parse", "--verify", "--quiet", `${ref}^{commit}`]);
    return true;
  } catch {
    return false;
  }
};

/**
 * `{ base, mergeBase }` for `requested` (or the default base); throws an
 * Error whose message says how to fetch a missing base.
 */
export const resolveBase = (requested) => {
  const base = requested ?? ["origin/main", "main"].find(exists);
  if (!base || !exists(base)) {
    throw new Error(
      `cannot find the base "${base ?? "origin/main"}" to compare with; run \`git fetch origin main\` (in CI: check out with fetch-depth 0)`,
    );
  }
  try {
    return { base, mergeBase: git(["merge-base", base, "HEAD"]).trim() };
  } catch {
    throw new Error(
      `no common history with "${base}"; run \`git fetch --unshallow\` or \`git fetch origin main\``,
    );
  }
};
