import { afterAll, beforeAll, expect, it } from "vitest";
import { extensionUrl, startFirefox, type Firefox, type Page } from "./harness";

// Bookmarking a drifted pinned tab in a real Firefox (ARC-51): the new
// bookmark becomes a new pinned entry and the tab moves to it; the old entry
// stays as it was, closed, and opens its page again.
let firefox: Firefox;
let sidebar: Page;

beforeAll(async () => {
  firefox = await startFirefox();
  sidebar = await firefox.openSidebarPage();
});

afterAll(() => firefox?.close());

interface Tab {
  id: number;
  url: string;
}

const entries = async () =>
  ((await firefox.sendToCore({ type: "pinnedTree" })) as { children: Record<string, unknown>[] }).children;

it("makes a new entry of a drifted pinned tab's bookmark, and the tab moves to it", async () => {
  const space = (await firefox.sendToCore({ type: "createSpace", name: "Work", color: "blue" })) as {
    id: string;
    containerId: string;
    folderId: string;
  };
  // The core starts with "Personal"; the test works in its own Space.
  await firefox.switchToEmptySpace(space);
  const inSpace = () =>
    sidebar.evaluate<Tab[]>(`browser.tabs.query({ cookieStoreId: ${JSON.stringify(space.containerId)} })`);
  const entryUrl = "about:blank";
  const tab = await sidebar.evaluate<Tab>(
    `browser.tabs.create({ url: ${JSON.stringify(entryUrl)}, cookieStoreId: ${JSON.stringify(space.containerId)}, active: true })`,
  );
  // What Firefox's Cmd+D saves, in the folder its panel shows by default.
  const old = await sidebar.evaluate<{ id: string }>(
    `browser.bookmarks.create({ parentId: "toolbar_____", title: "Blank", url: ${JSON.stringify(entryUrl)} })`,
  );
  await expect.poll(entries).toEqual([expect.objectContaining({ id: old.id, open: true })]);

  // Firefox lets an extension navigate a tab to its own pages, and the test
  // profile has no network: the sidebar page is elsewhere.
  const away = extensionUrl("sidepanel.html");
  await sidebar.evaluate(`browser.tabs.update(${tab.id}, { url: ${JSON.stringify(away)} })`);
  await expect.poll(entries).toEqual([expect.objectContaining({ id: old.id, open: true, drifted: true })]);

  const bookmark = await sidebar.evaluate<{ id: string }>(
    `browser.bookmarks.create({ parentId: "toolbar_____", title: "Elsewhere", url: ${JSON.stringify(away)} })`,
  );

  await expect.poll(entries).toEqual([
    expect.objectContaining({ id: old.id, open: false, drifted: false }),
    expect.objectContaining({ id: bookmark.id, open: true, drifted: false }),
  ]);
  expect(await sidebar.evaluate(`browser.bookmarks.get(${JSON.stringify(bookmark.id)})`)).toEqual([
    expect.objectContaining({ parentId: space.folderId }),
  ]);
  expect(await sidebar.evaluate(`browser.bookmarks.get(${JSON.stringify(old.id)})`)).toEqual([
    expect.objectContaining({ parentId: space.folderId, title: "Blank", url: entryUrl }),
  ]);
  expect(await inSpace()).toEqual([expect.objectContaining({ id: tab.id, url: away })]);

  await firefox.sendToCore({ type: "openEntry", entryId: old.id });

  await expect.poll(entries).toEqual([
    expect.objectContaining({ id: old.id, open: true }),
    expect.objectContaining({ id: bookmark.id, open: true }),
  ]);
  expect((await inSpace()).map((t) => t.url).sort()).toEqual([entryUrl, away].sort());
});
