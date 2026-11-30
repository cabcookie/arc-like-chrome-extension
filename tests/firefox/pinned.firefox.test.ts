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

const tabsIn = (containerId: string, page = sidebar) =>
  page.evaluate<Tab[]>(`browser.tabs.query({ cookieStoreId: ${JSON.stringify(containerId)} })`);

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

it("finds the bound tab again after the extension restarts", async () => {
  const space = (await firefox.sendToCore({ type: "createSpace", name: "Home", color: "green" })) as {
    id: string;
    containerId: string;
    folderId: string;
  };
  const entry = await sidebar.evaluate<{ id: string }>(
    `browser.bookmarks.create({ parentId: ${JSON.stringify(space.folderId)}, title: "Blank", url: "about:blank" })`,
  );
  const ask = (page: Page, message: unknown) =>
    page.evaluate(`browser.runtime.sendMessage(${JSON.stringify(message)})`);
  // The tree shows the active Space, which is still "Work": open the entry
  // through a Space switch, which the sidebar does not offer yet.
  await sidebar.evaluate(
    `browser.storage.local.get("spaces").then(({ spaces }) => browser.storage.local.set({ spaces: { ...spaces, activeSpaceId: ${JSON.stringify(space.id)} } }))`,
  );
  let page = await reloaded(sidebar);
  await ask(page, { type: "openEntry", entryId: entry.id });
  const [bound] = await tabsIn(space.containerId, page);

  page = await reloaded(page);

  expect(await ask(page, { type: "pinnedTree" })).toMatchObject({
    id: space.folderId,
    children: [{ id: entry.id, open: true }],
  });
  await ask(page, { type: "openEntry", entryId: entry.id });
  expect(await tabsIn(space.containerId, page)).toEqual([expect.objectContaining({ id: bound!.id })]);
});

const pause = () => new Promise((done) => setTimeout(done, 100));

/**
 * Reloads the extension from one of its pages, which restarts the background
 * script as an update or a crash would, and returns a new sidebar page once
 * the reloaded extension answers. Every page of the old one closes.
 */
async function reloaded(from: Page): Promise<Page> {
  await from.evaluate("(setTimeout(() => browser.runtime.reload(), 50), true)");
  for (let attempt = 0; attempt < 50; attempt++) {
    await pause();
    const closed = await from.evaluate("true").then(() => false, () => true);
    if (closed) break;
  }
  for (let attempt = 0; attempt < 50; attempt++) {
    await pause();
    try {
      const page = await firefox.openSidebarPage();
      await page.evaluate('browser.runtime.sendMessage({ type: "getState" })');
      return page;
    } catch {
      // The extension is still reloading.
    }
  }
  throw new Error("The extension did not come back after its reload");
}
