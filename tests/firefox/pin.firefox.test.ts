import { afterAll, beforeAll, expect, it } from "vitest";
import { startFirefox, type Firefox, type Page } from "./harness";

// Pinning with Firefox's own bookmark in a real Firefox (ARC-37): a new
// bookmark of the active tab moves into the Space's folder and binds the tab;
// removing it unpins, and the undo pins it again.
let firefox: Firefox;
let sidebar: Page;

beforeAll(async () => {
  firefox = await startFirefox();
  sidebar = await firefox.openSidebarPage();
});

afterAll(() => firefox?.close());

const temporaryTabIds = async () =>
  ((await firefox.sendToCore({ type: "temporaryTabs" })) as { id: number }[]).map((t) => t.id);

const entries = async () =>
  ((await firefox.sendToCore({ type: "pinnedTree" })) as { children: { id: string; open: boolean }[] }).children;

it("pins the active tab when it is bookmarked, unpins it when the bookmark is removed, and undoes the unpin", async () => {
  const space = (await firefox.sendToCore({ type: "createSpace", name: "Work", color: "blue" })) as {
    id: string;
    containerId: string;
    folderId: string;
  };
  // The core starts with "Personal"; the test works in its own Space.
  await firefox.sendToCore({ type: "switchSpace", spaceId: space.id });
  const tab = await sidebar.evaluate<{ id: number }>(
    `browser.tabs.create({ url: "about:blank", cookieStoreId: ${JSON.stringify(space.containerId)}, active: true })`,
  );
  await expect.poll(temporaryTabIds).toEqual([tab.id]);

  // What Firefox's Cmd+D saves, in the folder its panel shows by default.
  const bookmark = await sidebar.evaluate<{ id: string }>(
    `browser.bookmarks.create({ parentId: "toolbar_____", title: "Blank", url: "about:blank" })`,
  );

  await expect.poll(entries).toEqual([expect.objectContaining({ id: bookmark.id, open: true })]);
  expect(await sidebar.evaluate(`browser.bookmarks.get(${JSON.stringify(bookmark.id)})`)).toEqual([
    expect.objectContaining({ parentId: space.folderId }),
  ]);
  expect(await temporaryTabIds()).toEqual([]);

  await sidebar.evaluate(`browser.bookmarks.remove(${JSON.stringify(bookmark.id)})`);

  await expect.poll(temporaryTabIds).toEqual([tab.id]);
  expect(await entries()).toEqual([]);

  const undone = (await firefox.sendToCore({ type: "undoUnpin", entryId: bookmark.id })) as { entryId: string };

  expect(await entries()).toEqual([expect.objectContaining({ id: undone.entryId, open: true })]);
  expect(await temporaryTabIds()).toEqual([]);
});
