import { afterAll, beforeAll, expect, it } from "vitest";
import { startFirefox, type Firefox } from "./harness";

// ARC-63: on a brand-new profile, Firefox imports its default bookmarks once
// Places has started (PlacesBrowserStartup.initPlaces), with `replace: true`,
// which erases every bookmark first. When that runs after the core created
// "Other Bookmarks › Spaces", the root folder and every Space's folder are
// gone. The test runs the same import, the way Firefox runs it, after the
// core has started, and then creates a Space.
let firefox: Firefox;

beforeAll(async () => {
  firefox = await startFirefox();
});

afterAll(() => firefox?.close());

/** Firefox's first-run import of its default bookmarks, as initPlaces calls it. */
const importDefaultBookmarks = () =>
  firefox.runPrivileged(`(async () => {
    const { BookmarkHTMLUtils } = ChromeUtils.importESModule("resource://gre/modules/BookmarkHTMLUtils.sys.mjs");
    const { PlacesUtils } = ChromeUtils.importESModule("resource://gre/modules/PlacesUtils.sys.mjs");
    await BookmarkHTMLUtils.importFromURL("chrome://browser/content/default-bookmarks.html", {
      replace: true,
      source: PlacesUtils.bookmarks.SOURCES.RESTORE_ON_STARTUP,
    });
    return true;
  })()`);

type Check = { roots: number; spaces: { name: string; parentId: string | undefined }[]; rootId: string };

/** The folders "Spaces" in Other Bookmarks, and where each Space's folder is. */
const check = async () => {
  const page = await firefox.openSidebarPage();
  const result = await page.evaluate<Check>(`(async () => {
    const { spaces } = await browser.storage.local.get("spaces");
    const roots = (await browser.bookmarks.getChildren("unfiled_____")).filter((n) => !n.url && n.title === "Spaces");
    const parentOf = (id) => browser.bookmarks.get(id).then(([n]) => n.parentId, () => undefined);
    return {
      roots: roots.length,
      rootId: roots[0]?.id,
      spaces: await Promise.all(spaces.spaces.map(async (s) => ({ name: s.name, parentId: await parentOf(s.folderId) }))),
    };
  })()`);
  await page.close();
  return result;
};

it("creates a Space after Firefox's first-run import erased the root folder, in one new root folder", async () => {
  await firefox.sendToCore({ type: "sidebarState" });
  await expect(importDefaultBookmarks()).resolves.toBe(true);

  await expect(firefox.sendToCore({ type: "createSpace", name: "Work", color: "blue" })).resolves.toMatchObject({ name: "Work" });

  const { roots, rootId, spaces } = await check();
  expect(roots).toBe(1);
  expect(spaces).toEqual([
    { name: "Personal", parentId: rootId },
    { name: "Work", parentId: rootId },
  ]);
});
