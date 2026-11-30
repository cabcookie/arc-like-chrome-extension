#!/usr/bin/env node
// The beta plan (ARC-57, GENESIS.md "Releases and website"), run by the Beta
// workflow when pm pushes a tag vX.Y.Z-beta.N. The tag becomes a beta only
// when it sits on the branch release/X.Y, names the X.Y.Z in package.json,
// numbers on from the last beta of that X.Y.Z, and the branch holds the
// curated notes in release-notes/X.Y.md; otherwise the run stops and says
// why. Prints GitHub output lines: tag, version, version-name and notes.
//
// node scripts/release/beta.mjs --tag <tag>   plan the pushed tag
// node scripts/release/beta.mjs --dry-run     plan the next beta of package.json, without branch or notes
// node scripts/release/beta.mjs --next        print the next beta tag of package.json

import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import { git } from "../git-base.mjs";
import { parseTag } from "./version.mjs";

/** The file that holds the curated beta notes of `base` (X.Y.Z): release-notes/X.Y.md. */
export const notesPath = (base) => `release-notes/${base.split(".").slice(0, 2).join(".")}.md`;

/** The release branch of `base` (X.Y.Z): release/X.Y. */
export const releaseBranch = (base) => `release/${base.split(".").slice(0, 2).join(".")}`;

/** The tag of the next beta of `base`, given the repository's tags other than the one planned. */
export const nextBetaTag = (base, tags) => {
  const releases = tags.map(parseTag).filter((release) => release?.base === base);
  if (releases.some((release) => release.channel === "stable")) {
    throw new Error(`${base} is released; raise the version in package.json on ${releaseBranch(base)}`);
  }
  const last = Math.max(
    0,
    ...releases.filter((release) => release.channel === "beta").map((release) => release.number),
  );
  return `v${base}-beta.${last + 1}`;
};

const result = (release, base) => ({
  tag: release.tag,
  version: release.version,
  versionName: release.versionName,
  notes: notesPath(base),
});

/**
 * The beta that the pushed `tag` makes, given the X.Y.Z in package.json
 * (`base`), the repository's `tags`, the `branches` that contain the tagged
 * commit and the text of its notes file (`notes`, null when missing); throws
 * an Error that says what is wrong.
 */
export const planBeta = ({ tag, base, tags, branches, notes }) => {
  const release = parseTag(tag);
  if (release?.channel !== "beta") {
    throw new Error(`"${tag}" is no beta tag such as v0.2.0-beta.1`);
  }
  const branch = releaseBranch(release.base);
  if (!branches.some((name) => name === branch || name === `origin/${branch}`)) {
    throw new Error(`${tag} must be on the branch ${branch}; cut it from main first (docs/releases.md)`);
  }
  if (release.base !== base) {
    throw new Error(`${tag} is for ${release.base}, but package.json on the tagged commit says ${base}`);
  }
  const next = nextBetaTag(base, tags.filter((other) => other !== tag));
  if (next !== tag) {
    throw new Error(`the next beta of ${base} is ${next}, not ${tag}`);
  }
  if (!notes?.trim()) {
    throw new Error(
      `${notesPath(base)} is missing or empty on ${branch}: write the curated beta notes there (docs/releases.md)`,
    );
  }
  return result(release, base);
};

/** The beta a pull request's dry run builds: the next beta of `base`, without branch or notes. */
export const planDryRun = ({ base, tags }) => result(parseTag(nextBetaTag(base, tags)), base);

const lines = (output) => output.split("\n").filter(Boolean);

const output = (plan) =>
  Object.entries({ tag: plan.tag, version: plan.version, "version-name": plan.versionName, notes: plan.notes })
    .map(([key, value]) => `${key}=${value}\n`)
    .join("");

const main = () => {
  const { values } = parseArgs({
    options: {
      tag: { type: "string" },
      "dry-run": { type: "boolean", default: false },
      next: { type: "boolean", default: false },
    },
  });
  const { version: base } = JSON.parse(readFileSync("package.json", "utf8"));
  const tags = lines(git(["tag"]));
  try {
    if (values.next || values["dry-run"]) {
      const plan = planDryRun({ base, tags });
      if (values.next) {
        console.log(plan.tag);
        return;
      }
      process.stdout.write(output(plan));
      console.error(`beta: dry run of ${plan.tag}, without signing`);
      return;
    }
    if (!values.tag) {
      console.error("usage: beta.mjs --tag <tag> | --dry-run | --next");
      process.exit(1);
    }
    const branches = lines(git(["branch", "--all", "--format=%(refname:short)", "--contains", "HEAD"]));
    const path = notesPath(parseTag(values.tag)?.base ?? base);
    const notes = existsSync(path) ? readFileSync(path, "utf8") : null;
    const plan = planBeta({ tag: values.tag, base, tags, branches, notes });
    process.stdout.write(output(plan));
    console.error(`beta: ${plan.tag} with the notes in ${plan.notes}`);
  } catch (error) {
    console.error(`beta: ${error.message}`);
    process.exit(1);
  }
};

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
