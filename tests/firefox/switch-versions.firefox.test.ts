import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, expect, it } from "vitest";
import { finishedDownloads, openAddonsOptions, pickFileWith, type AddonsOptions } from "./addons";
import { startFirefox, type Firefox, type Page } from "./harness";

// ARC-117 in a real Firefox, where the user finds the options page: inside
// about:addons. Export settings… saves the file as a plain download, Import
// settings… opens Firefox's file picker, and the saved file comes back in.
const downloads = mkdtempSync(join(tmpdir(), "arc-downloads-"));
let firefox: Firefox;
let sidebar: Page;
let options: AddonsOptions;

beforeAll(async () => {
  firefox = await startFirefox({
    preferences: {
      "browser.download.folderList": 2,
      "browser.download.dir": downloads,
      "browser.download.useDownloadDir": true,
      // Firefox's downloads panel would open over the page and take the next click.
      "browser.download.alwaysOpenPanel": false,
    },
  });
  sidebar = await firefox.openSidebarPage();
  // Before about:addons opens: a new Space hides the tabs of the one before.
  await firefox.sendToCore({ type: "createSpace", name: "Work", color: "purple" });
  options = await openAddonsOptions(firefox, sidebar);
});

afterAll(async () => {
  await firefox?.close();
  rmSync(downloads, { recursive: true, force: true });
});

/** Polls until the check returns a value, for up to five seconds. */
async function eventually<T>(check: () => Promise<T | undefined>): Promise<T | undefined> {
  for (let attempt = 0; attempt < 50; attempt++) {
    const value = await check();
    if (value !== undefined) return value;
    await new Promise((done) => setTimeout(done, 100));
  }
  return undefined;
}

const statusLines = (name: "export" | "import") =>
  options.evaluate<string[]>(
    `[...options.document.querySelectorAll("[data-${name}-status] p")].map((line) => line.textContent)`,
  );

let saved: string | undefined;

it("saves the settings file as a plain download from the options page inside about:addons", async () => {
  await options.click("button[data-export]");

  const download = await eventually(async () => (await finishedDownloads(firefox))[0]);
  expect(download?.source).toMatch(/^blob:moz-extension:/);
  expect(download?.path).toMatch(new RegExp(`^${downloads}/browse-like-with-arc-settings-\\d{4}-\\d{2}-\\d{2}\\.json$`));
  saved = download!.path;
  const file = JSON.parse(readFileSync(saved, "utf8")) as { file: string; spaces: { name: string }[] };
  expect(file.file).toBe("browse-like-with-arc-settings");
  expect(file.spaces.map((space) => space.name).sort()).toEqual(["Personal", "Work"]);
  expect(await statusLines("export")).toEqual([`Saved as “${saved.slice(downloads.length + 1)}”.`]);
});

it("opens Firefox's file picker from about:addons and imports the saved file", async () => {
  expect(saved).toBeDefined();
  const pickerOpened = await pickFileWith(firefox, saved!);

  await options.click("button[data-import]");

  expect(await eventually(async () => ((await statusLines("import")).length > 0 ? statusLines("import") : undefined))).toEqual(
    ["Imported your settings and 2 Spaces."],
  );
  expect(await pickerOpened()).toBe(1);
});
