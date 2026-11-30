#!/usr/bin/env node
// The alpha plan (ARC-8, ARC-66), run by the Alpha workflow on every push to
// main: a run makes an alpha when the product (src/, public/,
// wxt.config.ts) changed since the last alpha, and then names the next alpha
// tag for the X.Y.Z in package.json. The alpha is unsigned, so no signing
// budget holds it back. Prints GitHub output lines: release=false, or
// release=true with tag, version and version-name.
//
// node scripts/release/plan.mjs

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { git } from "../git-base.mjs";
import { isProductChange } from "../changes.mjs";
import { nextAlphaTag, parseTag } from "./version.mjs";

const compare = (a, b) => {
  const [x, y] = [a, b].map((release) => [...release.base.split("."), release.number].map(Number));
  return x.reduce((order, part, i) => order || part - y[i], 0);
};

/** The highest alpha among `tags`, or null when there is none. */
export const lastAlphaTag = (tags) =>
  tags
    .map(parseTag)
    .filter((release) => release?.channel === "alpha")
    .sort(compare)
    .at(-1)?.tag ?? null;

/** Whether a run that sees `changedPaths` changed since the last alpha makes the next one. */
export const planAlpha = ({ base, tags, changedPaths }) => {
  if (!changedPaths.some(isProductChange)) return { release: false };
  const release = parseTag(nextAlphaTag(base, tags));
  return {
    release: true,
    tag: release.tag,
    version: release.version,
    versionName: release.versionName,
  };
};

const lines = (output) => output.split("\n").filter(Boolean);

/** The alpha tags reachable from HEAD, and the last of them. */
export const alphaHistory = () => {
  const tags = lines(git(["tag", "--merged", "HEAD"]));
  return { tags, last: lastAlphaTag(tags) };
};

const main = () => {
  const { version: base } = JSON.parse(readFileSync("package.json", "utf8"));
  const { tags, last } = alphaHistory();
  const changedPaths = last
    ? lines(git(["diff", "--name-only", "--no-renames", last, "HEAD", "--"]))
    : lines(git(["ls-files"]));
  const plan = planAlpha({ base, tags, changedPaths });
  const output = plan.release
    ? { release: true, tag: plan.tag, version: plan.version, "version-name": plan.versionName }
    : { release: false };
  process.stdout.write(
    Object.entries(output)
      .map(([key, value]) => `${key}=${value}\n`)
      .join(""),
  );
  const since = last ?? "the start";
  console.error(
    plan.release
      ? `plan: the product changed since ${since}; the next alpha is ${plan.tag}`
      : `plan: the product did not change since ${since}; no alpha`,
  );
};

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
