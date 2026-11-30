import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, expect, it } from "vitest";
import { startFirefox, type Firefox, type Page } from "./harness";

// ARC-68 in a real Firefox: a pinned tab whose page has a data: favicon keeps
// that icon in the sidebar once the tab is closed.
let firefox: Firefox;
let sidebar: Page;
let server: Server;
let pageUrl: string;

/** A 1 × 1 PNG, as a page's own data: favicon. */
const ICON =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";

beforeAll(async () => {
  server = createServer((_request, response) => {
    response.setHeader("Content-Type", "text/html");
    response.end(`<!doctype html><title>Icon page</title><link rel="icon" href="${ICON}"><p>Hello</p>`);
  });
  await new Promise<void>((listening) => server.listen(0, "127.0.0.1", listening));
  pageUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/page`;
  firefox = await startFirefox();
  sidebar = await firefox.openSidebarPage();
});

afterAll(async () => {
  await firefox?.close();
  server?.close();
});

interface Entry {
  id: string;
  open: boolean;
  favIconUrl?: string;
}

const entryIn = async (id: string) => {
  const state = (await firefox.sendToCore({ type: "sidebarState" })) as { pinned: { children: Entry[] } };
  return state.pinned.children.find((node) => node.id === id);
};

it("keeps a closed pinned tab's data: favicon in the sidebar", async () => {
  const space = (await firefox.sendToCore({ type: "createSpace", name: "Icons", color: "blue" })) as {
    id: string;
    containerId: string;
    folderId: string;
  };
  await firefox.switchToEmptySpace(space);
  const entry = await sidebar.evaluate<{ id: string }>(
    `browser.bookmarks.create({ parentId: ${JSON.stringify(space.folderId)}, title: "Icon page", url: ${JSON.stringify(pageUrl)} })`,
  );
  await firefox.sendToCore({ type: "openEntry", entryId: entry.id });
  // Firefox hands the tab's icon on re-encoded, so the entry keeps the data: image the tab reports.
  await expect
    .poll(() => entryIn(entry.id), { timeout: 5000 })
    .toMatchObject({ open: true, favIconUrl: expect.stringMatching(/^data:image\//) });
  const shown = (await entryIn(entry.id))!.favIconUrl;

  const [bound] = await sidebar.evaluate<{ id: number }[]>(
    `browser.tabs.query({ cookieStoreId: ${JSON.stringify(space.containerId)} })`,
  );
  await sidebar.evaluate(`browser.tabs.remove(${bound!.id})`);

  await expect.poll(() => entryIn(entry.id), { timeout: 5000 }).toMatchObject({ open: false, favIconUrl: shown });
  const row = `document.querySelector("[data-id='${entry.id}']")`;
  await expect
    .poll(() => sidebar.evaluate(`${row}?.classList.contains("closed") && ${row}.querySelector("img.favicon")?.src`))
    .toBe(shown);
  expect(await sidebar.evaluate(`${row}.querySelector(".open-dot")`)).toBeNull();
  expect(await sidebar.evaluate(`browser.bookmarks.get(${JSON.stringify(entry.id)})`)).toEqual([
    expect.objectContaining({ title: "Icon page", url: pageUrl }),
  ]);
});
