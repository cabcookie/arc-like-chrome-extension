#!/usr/bin/env node
// The signing step of the Alpha workflow (ARC-8): signs an alpha or beta
// build through addons.mozilla.org's unlisted channel with web-ext, which
// reads the secrets WEB_EXT_API_KEY and WEB_EXT_API_SECRET (factory/CONFIG.md)
// from the environment, and names the signed file after the version name.
// Stable is listed on addons.mozilla.org, which the owner decides, so it is
// not signed here. --dry-run prints the command and the file instead.
//
// When addons.mozilla.org throttles the signing (ARC-65), the run fails with
// the wait and what to do, and --throttle-file, when given, receives the time
// the throttle lifts, which the alpha plan reads.
//
// node scripts/release/sign.mjs [--dry-run] --source-dir <build> --artifacts-dir <dir> [--throttle-file <path>]

import { spawn } from "node:child_process";
import { mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import { CHANNELS } from "./channels.mjs";
import { throttleEnd, throttleMessage, throttleWait } from "./throttle.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const WEB_EXT = join(ROOT, "node_modules", ".bin", "web-ext");
const SECRETS = ["WEB_EXT_API_KEY", "WEB_EXT_API_SECRET"];

/** The web-ext arguments that sign the build with `manifest`, and the signed file's path. */
export const signPlan = (manifest, { sourceDir, artifactsDir }) => {
  const id = manifest.browser_specific_settings?.gecko?.id;
  if (id !== CHANNELS.alpha.id && id !== CHANNELS.beta.id) {
    throw new Error(`only alpha and beta builds are signed here, not the add-on "${id ?? "without an id"}"`);
  }
  return {
    args: ["sign", "--channel", "unlisted", "--source-dir", sourceDir, "--artifacts-dir", artifactsDir],
    file: join(artifactsDir, `browse-like-with-arc-${manifest.version_name ?? manifest.version}.xpi`),
  };
};

/**
 * Why signing the build with `manifest` failed, from web-ext's `output`: the
 * message the run fails with, and when the throttle lifts if it was one.
 */
export const signFailure = ({ output, manifest, now }) => {
  const seconds = throttleWait(output);
  if (seconds === null) {
    return { message: "sign: web-ext could not sign the build; its output above says why", throttle: null };
  }
  const id = manifest.browser_specific_settings.gecko.id;
  const channel = id === CHANNELS.beta.id ? "beta" : "alpha";
  return {
    message: throttleMessage({ seconds, now, channel }),
    throttle: { until: throttleEnd(seconds, now).toISOString() },
  };
};

/** Runs web-ext with `args`, passing its output on, and resolves to its exit code and output. */
const webExt = (args) =>
  new Promise((resolve, reject) => {
    const child = spawn(WEB_EXT, args, { stdio: ["inherit", "pipe", "pipe"] });
    let output = "";
    child.stdout.on("data", (chunk) => {
      process.stdout.write(chunk);
      output += chunk;
    });
    child.stderr.on("data", (chunk) => {
      process.stderr.write(chunk);
      output += chunk;
    });
    child.on("error", reject);
    child.on("close", (status) => resolve({ status, output }));
  });

const xpis = (dir) => readdirSync(dir).filter((name) => name.endsWith(".xpi"));

const main = async () => {
  const { values } = parseArgs({
    options: {
      "dry-run": { type: "boolean", default: false },
      "source-dir": { type: "string" },
      "artifacts-dir": { type: "string" },
      "throttle-file": { type: "string" },
    },
  });
  const sourceDir = values["source-dir"];
  const artifactsDir = values["artifacts-dir"];
  if (!sourceDir || !artifactsDir) {
    console.error("usage: sign.mjs [--dry-run] --source-dir <build> --artifacts-dir <dir>");
    process.exit(1);
  }
  const manifest = JSON.parse(readFileSync(join(sourceDir, "manifest.json"), "utf8"));
  const plan = signPlan(manifest, { sourceDir, artifactsDir });
  if (values["dry-run"]) {
    console.log(`web-ext ${plan.args.join(" ")}`);
    console.log(plan.file);
    return;
  }
  const missing = SECRETS.filter((name) => !process.env[name]);
  if (missing.length > 0) {
    console.error(`sign: ${missing.join(" and ")} must be set (GitHub Actions secrets, factory/CONFIG.md)`);
    process.exit(1);
  }
  mkdirSync(artifactsDir, { recursive: true });
  const before = new Set(xpis(artifactsDir));
  const { status, output } = await webExt(plan.args);
  if (status !== 0) {
    const failure = signFailure({ output, manifest, now: new Date() });
    if (failure.throttle && values["throttle-file"]) {
      writeFileSync(values["throttle-file"], `${JSON.stringify(failure.throttle)}\n`);
    }
    console.error(`::error::${failure.message}`);
    process.exit(1);
  }
  const signed = xpis(artifactsDir).filter((name) => !before.has(name));
  if (signed.length !== 1) {
    console.error(`sign: expected one signed file in ${artifactsDir}, found ${signed.length}`);
    process.exit(1);
  }
  renameSync(join(artifactsDir, signed[0]), plan.file);
  console.log(plan.file);
};

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
