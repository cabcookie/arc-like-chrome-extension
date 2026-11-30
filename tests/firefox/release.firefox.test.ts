import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { build } from "wxt";
import { afterAll, beforeAll, expect, it } from "vitest";
import { startFirefox, type Firefox } from "./harness";

// An alpha build in Firefox (ARC-8): what Firefox reports as its version.
// Firefox's manifest schema has no version_name (checked in Firefox 161), so
// Firefox ignores the stage the build carries there and reports, and shows in
// about:addons, only the numeric version. This test fails the day Firefox
// starts reading version_name; docs/releases.md says what to do then.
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

it("reports the alpha's numeric version, and no version name, since Firefox ignores version_name", async () => {
  const sidebar = await firefox.openSidebarPage();
  expect(
    await sidebar.evaluate("browser.management.getSelf().then(({ version, versionName }) => ({ version, versionName }))"),
  ).toEqual({ version: "0.1.0.1" });
});

it("reports the alpha's name with its stage (ARC-29)", async () => {
  const sidebar = await firefox.openSidebarPage();
  expect(await sidebar.evaluate("browser.management.getSelf().then(({ name }) => name)")).toBe(
    "Browse-like-with-Arc Alpha",
  );
});
