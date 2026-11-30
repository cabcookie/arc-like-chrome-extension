#!/usr/bin/env node
// The signing step of the Alpha workflow (ARC-8): signs an alpha or beta
// build through addons.mozilla.org's unlisted channel with web-ext, which
// reads the secrets WEB_EXT_API_KEY and WEB_EXT_API_SECRET (factory/CONFIG.md)
// from the environment, and names the signed file after the version name.
// Stable is listed on addons.mozilla.org, which the owner decides, so it is
// not signed here. --dry-run prints the command and the file instead.
//
// node scripts/release/sign.mjs [--dry-run] --source-dir <build> --artifacts-dir <dir>

import { execFileSync } from "node:child_process";
import { mkdirSync, readdirSync, readFileSync, renameSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import { CHANNELS } from "./channels.mjs";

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

const xpis = (dir) => readdirSync(dir).filter((name) => name.endsWith(".xpi"));

const main = () => {
  const { values } = parseArgs({
    options: {
      "dry-run": { type: "boolean", default: false },
      "source-dir": { type: "string" },
      "artifacts-dir": { type: "string" },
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
  execFileSync(WEB_EXT, plan.args, { stdio: "inherit" });
  const signed = xpis(artifactsDir).filter((name) => !before.has(name));
  if (signed.length !== 1) {
    console.error(`sign: expected one signed file in ${artifactsDir}, found ${signed.length}`);
    process.exit(1);
  }
  renameSync(join(artifactsDir, signed[0]), plan.file);
  console.log(plan.file);
};

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
