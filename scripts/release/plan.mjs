#!/usr/bin/env node
// The alpha plan (ARC-8, ARC-65), run by the Alpha workflow on every push to
// main and on its schedule: a run makes an alpha only when the product (src/,
// public/, wxt.config.ts) changed since the last alpha and the alpha budget
// allows one, and then names the next alpha tag for the X.Y.Z in
// package.json. The last alpha's time is when its GitHub release was
// published (`gh release view`); --throttle-file names the file in which
// sign.mjs noted when addons.mozilla.org accepts a submission again. Prints
// GitHub output lines: release=false, with wait-until when the budget or a
// throttle holds a product change back, or release=true with tag, version
// and version-name.
//
// node scripts/release/plan.mjs [--throttle-file <path>]

import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { parseArgs } from "node:util";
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

/**
 * The alpha budget (ARC-65): alphas keep this many minutes apart, so at most
 * 16 a day use the 24 submissions a day that addons.mozilla.org grants the
 * signing key, and 8 stay free for betas and re-runs.
 */
export const ALPHA_INTERVAL_MINUTES = 90;

/** When the budget or a throttle lets the next alpha sign, if that is later than `now`. */
const waitFor = ({ lastAlphaAt, throttledUntil, now }) => {
  const budget = lastAlphaAt ? lastAlphaAt.getTime() + ALPHA_INTERVAL_MINUTES * 60_000 : 0;
  const throttle = throttledUntil ? throttledUntil.getTime() : 0;
  const until = Math.max(budget, throttle);
  if (until <= now.getTime()) return null;
  return { waitUntil: new Date(until).toISOString(), reason: throttle > budget ? "throttled" : "budget" };
};

/**
 * Whether a run that sees `changedPaths` changed since the last alpha makes
 * the next one: only when the product changed, the last alpha was signed at
 * least ALPHA_INTERVAL_MINUTES before `now`, and addons.mozilla.org's
 * throttle, if a signing met one, has lifted.
 */
export const planAlpha = ({ base, tags, changedPaths, lastAlphaAt = null, throttledUntil = null, now = new Date() }) => {
  if (!changedPaths.some(isProductChange)) return { release: false };
  const wait = waitFor({ lastAlphaAt, throttledUntil, now });
  if (wait) return { release: false, ...wait };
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

/** When the GitHub release of `tag` was published. */
const publishedAt = (tag) =>
  new Date(
    execFileSync("gh", ["release", "view", tag, "--json", "publishedAt", "--jq", ".publishedAt"], {
      encoding: "utf8",
    }).trim(),
  );

/** The time in the throttle file at `path`, or null when there is none. */
const throttleTime = (path) => (path && existsSync(path) ? new Date(JSON.parse(readFileSync(path, "utf8")).until) : null);

const explain = (plan, last) => {
  const since = last ?? "the start";
  if (plan.release) return `plan: the product changed since ${since}; the next alpha is ${plan.tag}`;
  if (!plan.waitUntil) return `plan: the product did not change since ${since}; no alpha`;
  const why =
    plan.reason === "throttled"
      ? "addons.mozilla.org throttled the last signing"
      : `alphas keep ${ALPHA_INTERVAL_MINUTES} minutes apart (docs/releases.md)`;
  return `plan: the product changed since ${since}, but ${why}; the next run from ${plan.waitUntil} signs it`;
};

const main = () => {
  const { values } = parseArgs({ options: { "throttle-file": { type: "string" } } });
  const { version: base } = JSON.parse(readFileSync("package.json", "utf8"));
  const { tags, last } = alphaHistory();
  const changedPaths = last
    ? lines(git(["diff", "--name-only", "--no-renames", last, "HEAD", "--"]))
    : lines(git(["ls-files"]));
  const plan = planAlpha({
    base,
    tags,
    changedPaths,
    lastAlphaAt: last && changedPaths.some(isProductChange) ? publishedAt(last) : null,
    throttledUntil: throttleTime(values["throttle-file"]),
  });
  const output = plan.release
    ? { release: true, tag: plan.tag, version: plan.version, "version-name": plan.versionName }
    : { release: false, ...(plan.waitUntil && { "wait-until": plan.waitUntil }) };
  process.stdout.write(
    Object.entries(output)
      .map(([key, value]) => `${key}=${value}\n`)
      .join(""),
  );
  console.error(explain(plan, last));
};

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
