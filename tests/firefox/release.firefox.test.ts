import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { build } from "wxt";
import { afterAll, beforeAll, expect, it } from "vitest";
import { startFirefox, type Firefox } from "./harness";

// An alpha build in Firefox (ARC-8): the version name Firefox reports, and
// shows in about:addons, carries the stage; the version stays numeric.
const outDir = mkdtempSync(join(tmpdir(), "arc-alpha-"));
let firefox: Firefox;

beforeAll(async () => {
  process.env.ARC_RELEASE = "v0.1.0-alpha.1";
  try {
    await build({ outDir });
  } finally {
    delete process.env.ARC_RELEASE;
  }
  firefox = await startFirefox({ build: join(outDir, "firefox-mv3") });
});

afterAll(async () => {
  await firefox?.close();
  rmSync(outDir, { recursive: true, force: true });
});

it("reports the alpha's version name with its stage, and its numeric version", async () => {
  const sidebar = await firefox.openSidebarPage();
  expect(
    await sidebar.evaluate("browser.management.getSelf().then(({ version, versionName }) => ({ version, versionName }))"),
  ).toEqual({ version: "0.1.0.1", versionName: "0.1.0-alpha.1" });
});
