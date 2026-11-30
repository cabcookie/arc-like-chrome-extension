import { afterAll, beforeAll, expect, it } from "vitest";
import { startFirefox, type Firefox, type Page } from "./harness";

// Pinned entries in a real Firefox (ARC-20): an entry opens as its bound tab
// in the Space's container, and closing that tab keeps the entry.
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
  cookieStoreId: string;
}

const tabsIn = (containerId: string) =>
  sidebar.evaluate<Tab[]>(`browser.tabs.query({ cookieStoreId: ${JSON.stringify(containerId)} })`);

it("opens an entry as its bound tab in the Space's container, and keeps the entry when the tab closes", async () => {
  const space = (await firefox.sendToCore({ type: "createSpace", name: "Work", color: "blue" })) as {
    containerId: string;
    folderId: string;
  };
  const entry = await sidebar.evaluate<{ id: string }>(
    `browser.bookmarks.create({ parentId: ${JSON.stringify(space.folderId)}, title: "Blank", url: "about:blank" })`,
  );

  await firefox.sendToCore({ type: "openEntry", entryId: entry.id });
  const [bound, ...others] = await tabsIn(space.containerId);
  expect(others).toEqual([]);
  expect(await firefox.sendToCore({ type: "pinnedTree" })).toMatchObject({
    children: [{ kind: "entry", id: entry.id, open: true }],
  });

  await firefox.sendToCore({ type: "openEntry", entryId: entry.id });
  expect(await tabsIn(space.containerId)).toHaveLength(1);

  await sidebar.evaluate(`browser.tabs.remove(${bound!.id})`);

  await expect
    .poll(() => firefox.sendToCore({ type: "pinnedTree" }))
    .toMatchObject({ children: [{ kind: "entry", id: entry.id, title: "Blank", open: false }] });
  expect(await sidebar.evaluate(`browser.bookmarks.get(${JSON.stringify(entry.id)})`)).toEqual([
    expect.objectContaining({ id: entry.id, url: "about:blank" }),
  ]);
});
