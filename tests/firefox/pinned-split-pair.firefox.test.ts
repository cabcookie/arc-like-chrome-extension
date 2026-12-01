import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, expect, it } from "vitest";
import { startFirefox, type Firefox, type Page } from "./harness";

// ARC-93 in a real Firefox: a split pair pinned as a folder "◫ …", opened
// again tiled after both its windows closed, and unpinned with undo.
let firefox: Firefox;
let sidebar: Page;
let server: Server;
let origin: string;
let containerId: string;

beforeAll(async () => {
  server = createServer((request, response) => {
    response.setHeader("Content-Type", "text/html");
    response.write("<!doctype html><html><head>");
    // The right page's title arrives late, as it can on a busy machine (ARC-110):
    // its window and address exist well before its title does.
    const titleDelay = request.url === "/right" ? 1500 : 0;
    setTimeout(() => {
      response.end(
        `<title>${request.url}</title></head>` +
          `<body><a id="link" href="/right" style="font-size: 40px">Right page</a></body></html>`,
      );
    }, titleDelay);
  });
  await new Promise<void>((listening) => server.listen(0, "127.0.0.1", listening));
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  firefox = await startFirefox();
  sidebar = await firefox.openSidebarPage();
  const space = (await firefox.sendToCore({ type: "createSpace", name: "Pairs", color: "blue" })) as {
    id: string;
    containerId: string;
  };
  await firefox.switchToEmptySpace(space);
  containerId = space.containerId;
  await firefox.sendToCore({ type: "setExperimental", on: true });
});

afterAll(async () => {
  await firefox?.close();
  server?.close();
});

interface WindowInfo {
  id: number;
  left: number;
  width: number;
  tabs: { id: number; url: string; cookieStoreId: string }[];
}

const windows = () =>
  sidebar.evaluate<WindowInfo[]>(
    `browser.windows.getAll({ populate: true }).then((all) => all.map((w) => ({
      id: w.id,
      left: w.left,
      width: w.width,
      tabs: w.tabs.map((t) => ({ id: t.id, url: t.url, cookieStoreId: t.cookieStoreId })),
    })))`,
  );

/** The window that shows the URL, if any. */
const windowOf = async (url: string) => (await windows()).find((w) => w.tabs.some((t) => t.url === url));

/** The titles of the tabs that show the URLs, in their order. */
const tabTitles = (urls: string[]) =>
  sidebar.evaluate<(string | undefined)[]>(
    `browser.tabs.query({}).then((tabs) => ${JSON.stringify(urls)}.map((url) => tabs.find((t) => t.url === url)?.title))`,
  );

const children = (id: string) =>
  sidebar.evaluate<{ title: string; url?: string }[]>(
    `browser.bookmarks.getChildren(${JSON.stringify(id)}).then((nodes) => nodes.map(({ title, url }) => ({ title, url })))`,
  );

const titleOf = (id: string) =>
  sidebar.evaluate<string>(`browser.bookmarks.get(${JSON.stringify(id)}).then(([node]) => node.title)`);

const exists = (id: string) =>
  sidebar.evaluate<boolean>(`browser.bookmarks.get(${JSON.stringify(id)}).then(() => true, () => false)`);

/** The pair's two entries in the sidebar's state, with their bound tabs. */
const entriesOf = async (pairId: string) => {
  const state = (await firefox.sendToCore({ type: "sidebarState" })) as {
    pinned: { children: { id: string; pair?: { name: string }; children?: { tabId?: number; url: string }[] }[] };
  };
  return state.pinned.children.find((node) => node.id === pairId);
};

it("pins a split pair, opens it tiled after both its windows closed, and unpins it with undo", async () => {
  const left = `${origin}/left`;
  const right = `${origin}/right`;
  const page = await firefox.openTabIn(left, containerId);
  // The left page in a window of its own, so both windows of the pair can close.
  const leftTab = (await windowOf(left))!.tabs.find((t) => t.url === left)!.id;
  await sidebar.evaluate(`browser.windows.create({ tabId: ${leftTab} }).then(() => true)`);
  await page.click("#link", { alt: true });
  await expect.poll(async () => (await windowOf(right))?.id).toBeDefined();
  // The pair is named after its pages' titles, so it is pinned once both have one.
  await expect.poll(() => tabTitles([left, right]), { timeout: 10_000 }).toEqual(["/left", "/right"]);

  const { pairId } = (await firefox.sendToCore({ type: "pinSplitPair", tabId: leftTab })) as { pairId: string };

  expect(await titleOf(pairId)).toBe("◫ /left + /right");
  expect(await children(pairId)).toEqual([
    { title: "/left", url: left },
    { title: "/right", url: right },
  ]);
  expect((await entriesOf(pairId))?.pair).toEqual({ name: "/left + /right" });

  // Both windows of the pair close.
  const paired = [(await windowOf(left))!.id, (await windowOf(right))!.id];
  await sidebar.evaluate(`Promise.all(${JSON.stringify(paired)}.map((id) => browser.windows.remove(id))).then(() => true)`);
  await expect.poll(async () => (await windows()).filter((w) => paired.includes(w.id))).toEqual([]);

  const area = { left: 0, top: 0, width: 1200, height: 800 };
  await firefox.sendToCore({ type: "openSplitPair", pairId, area });

  await expect.poll(async () => [Boolean(await windowOf(left)), Boolean(await windowOf(right))]).toEqual([true, true]);
  const [leftWindow, rightWindow] = [(await windowOf(left))!, (await windowOf(right))!];
  expect(leftWindow.id).not.toBe(rightWindow.id);
  expect([...leftWindow.tabs, ...rightWindow.tabs].map((t) => t.cookieStoreId)).toEqual([containerId, containerId]);
  // Tiled, the left page on the left, where headless Firefox places windows.
  expect(leftWindow.left).toBeLessThan(rightWindow.left);
  const bound = (await entriesOf(pairId))!.children!.map((entry) => entry.tabId);
  expect(bound).toEqual([leftWindow.tabs[0]!.id, rightWindow.tabs[0]!.id]);

  await firefox.sendToCore({ type: "unpinSplitPair", pairId });

  expect(await exists(pairId)).toBe(false);
  expect([Boolean(await windowOf(left)), Boolean(await windowOf(right))]).toEqual([true, true]);

  const { entryId } = (await firefox.sendToCore({ type: "undoUnpin", entryId: pairId })) as { entryId: string };

  expect(await titleOf(entryId)).toBe("◫ /left + /right");
  expect((await children(entryId)).map((c) => c.url)).toEqual([left, right]);
  await expect
    .poll(async () => (await entriesOf(entryId))?.children?.map((entry) => entry.tabId))
    .toEqual(bound);
});
