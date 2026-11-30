// Tests of the signing step (ARC-8), by dry run: it signs an alpha or beta
// build through addons.mozilla.org's unlisted channel with web-ext, using the
// secrets factory/CONFIG.md names, and names the signed file after the
// version name.
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { CHANNELS } from "./channels.mjs";
import { signFailure, signPlan } from "./sign.mjs";

const SIGN = join(dirname(fileURLToPath(import.meta.url)), "sign.mjs");

const manifest = (channel, versionName = "0.1.0-alpha.4") => ({
  version: "0.1.0.4",
  version_name: versionName,
  browser_specific_settings: { gecko: { id: CHANNELS[channel].id } },
});

test("an alpha build is signed unlisted, and its file named after the version name", () => {
  assert.deepEqual(signPlan(manifest("alpha"), { sourceDir: "build", artifactsDir: "signed" }), {
    args: ["sign", "--channel", "unlisted", "--source-dir", "build", "--artifacts-dir", "signed"],
    file: join("signed", "browse-like-with-arc-0.1.0-alpha.4.xpi"),
  });
  assert.equal(
    signPlan(manifest("beta", "0.1.0-beta.2"), { sourceDir: "b", artifactsDir: "s" }).file,
    join("s", "browse-like-with-arc-0.1.0-beta.2.xpi"),
  );
});

test("a stable build, or one without a channel's id, is not signed here", () => {
  assert.throws(() => signPlan(manifest("stable"), { sourceDir: "b", artifactsDir: "s" }), /only alpha and beta/);
  assert.throws(
    () => signPlan({ version: "0.1.0", browser_specific_settings: { gecko: {} } }, { sourceDir: "b", artifactsDir: "s" }),
    /only alpha and beta/,
  );
});

test("a throttled signing fails with the wait, and notes when the throttle lifts", () => {
  const output = '"detail": "Request was throttled. Expected available in 3600 seconds."';
  const failure = signFailure({ output, manifest: manifest("beta"), now: new Date("2026-11-30T18:00:00Z") });
  assert.match(failure.message, /^sign: addons\.mozilla\.org throttled the signing; it accepts the next submission in 1 h 0 min, at 2026-11-30 19:00 UTC\./);
  assert.match(failure.message, /re-run the failed job/);
  assert.deepEqual(failure.throttle, { until: "2026-11-30T19:00:00.000Z" });
  assert.match(signFailure({ output, manifest: manifest("alpha"), now: new Date() }).message, /first Alpha run/);
});

test("any other failed signing fails with web-ext's own words, and no throttle", () => {
  assert.deepEqual(
    signFailure({ output: "WebExtError: Submission failed", manifest: manifest("alpha"), now: new Date() }),
    { message: "sign: web-ext could not sign the build; its output above says why", throttle: null },
  );
});

/** A folder holding a build's manifest. */
const build = (contents) => {
  const dir = mkdtempSync(join(tmpdir(), "arc-sign-"));
  writeFileSync(join(dir, "manifest.json"), JSON.stringify(contents));
  return dir;
};

test("the dry run prints the web-ext command and the signed file, without secrets", () => {
  const dir = build(manifest("alpha"));
  try {
    const env = { ...process.env };
    delete env.WEB_EXT_API_KEY;
    delete env.WEB_EXT_API_SECRET;
    const output = execFileSync(
      "node",
      [SIGN, "--dry-run", "--source-dir", dir, "--artifacts-dir", "signed"],
      { encoding: "utf8", env },
    );
    assert.equal(
      output,
      `web-ext sign --channel unlisted --source-dir ${dir} --artifacts-dir signed\n` +
        `${join("signed", "browse-like-with-arc-0.1.0-alpha.4.xpi")}\n`,
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("signing for real refuses to start without both secrets", () => {
  const dir = build(manifest("alpha"));
  try {
    const env = { ...process.env, WEB_EXT_API_KEY: "key" };
    delete env.WEB_EXT_API_SECRET;
    const run = spawnSync("node", [SIGN, "--source-dir", dir, "--artifacts-dir", "signed"], { encoding: "utf8", env });
    assert.equal(run.status, 1);
    assert.match(run.stderr, /WEB_EXT_API_SECRET/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
