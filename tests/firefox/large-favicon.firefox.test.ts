import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, expect, it } from "vitest";
import { startFirefox, type Firefox, type Page } from "./harness";
import { icoOf, noisyPng } from "./png";

// ARC-71 in a real Firefox: a page that links only a large icon still leaves
// its closed pinned tab with a favicon, scaled down to 32 × 32 px.
const FAVICON_MAX_LENGTH = 8192;
const PNG_192 = noisyPng(192);
const ICO_192 = icoOf(noisyPng(192), 192);
/** An SVG icon whose data: URL is over the cap. */
const LARGE_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 192 192">' +
  Array.from(
    { length: 300 },
    (_, i) => `<circle cx="${i % 192}" cy="${(i * 7) % 192}" r="${i % 20}" fill="#${((i * 4567) % 0xffffff).toString(16).padStart(6, "0")}"/>`,
  ).join("") +
  "</svg>";

let firefox: Firefox;
let sidebar: Page;
let server: Server;
let origin: string;

beforeAll(async () => {
  server = createServer((request, response) => {
    if (request.url === "/icon-192.png") {
      response.setHeader("Content-Type", "image/png");
      response.end(PNG_192);
      return;
    }
    if (request.url === "/favicon.ico") {
      response.setHeader("Content-Type", "image/x-icon");
      response.end(ICO_192);
      return;
    }
    if (request.url === "/icon.svg") {
      response.setHeader("Content-Type", "image/svg+xml");
      response.end(LARGE_SVG);
      return;
    }
    const icons: Record<string, string> = { "/svg-icon": "/icon.svg", "/ico-icon": "/favicon.ico" };
    const icon = icons[request.url ?? ""] ?? "/icon-192.png";
    response.setHeader("Content-Type", "text/html");
    response.end(`<!doctype html><title>Icon page</title><link rel="icon" href="${icon}"><p>Hello</p>`);
  });
  await new Promise<void>((listening) => server.listen(0, "127.0.0.1", listening));
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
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

/** The size of a data: image, as the sidebar page decodes it. */
const sizeOf = (url: string) =>
  sidebar.evaluate<{ width: number; height: number }>(
    `(async () => { const image = new Image(); image.src = ${JSON.stringify(url)}; await image.decode(); return { width: image.naturalWidth, height: image.naturalHeight }; })()`,
  );

/**
 * Pins the page in a Space of its own, opens it, checks that its tab's icon is
 * over the cap, closes the tab, and returns the favicon the closed entry shows.
 */
async function closedFaviconOf(name: string, url: string): Promise<string | undefined> {
  const space = (await firefox.sendToCore({ type: "createSpace", name, color: "blue" })) as {
    id: string;
    containerId: string;
    folderId: string;
  };
  await firefox.switchToEmptySpace(space);
  const entry = await sidebar.evaluate<{ id: string }>(
    `browser.bookmarks.create({ parentId: ${JSON.stringify(space.folderId)}, title: "Icon page", url: ${JSON.stringify(url)} })`,
  );
  await firefox.sendToCore({ type: "openEntry", entryId: entry.id });
  await expect
    .poll(() => entryIn(entry.id), { timeout: 5000 })
    .toMatchObject({ open: true, favIconUrl: expect.stringMatching(/^data:image\//) });
  expect((await entryIn(entry.id))!.favIconUrl!.length).toBeGreaterThan(FAVICON_MAX_LENGTH);

  const [bound] = await sidebar.evaluate<{ id: number }[]>(
    `browser.tabs.query({ cookieStoreId: ${JSON.stringify(space.containerId)} })`,
  );
  await sidebar.evaluate(`browser.tabs.remove(${bound!.id})`);
  await expect.poll(() => entryIn(entry.id), { timeout: 5000 }).toMatchObject({ open: false });
  await expect.poll(async () => (await entryIn(entry.id))?.favIconUrl, { timeout: 5000 }).toBeDefined();
  const row = `document.querySelector("[data-id='${entry.id}']")`;
  const shown = (await entryIn(entry.id))!.favIconUrl;
  await expect.poll(() => sidebar.evaluate(`${row}?.querySelector("img.favicon")?.src`)).toBe(shown);
  return shown;
}

it("keeps a 192 px favicon, scaled down to 32 × 32 px, for a closed pinned tab", async () => {
  const shown = await closedFaviconOf("Large icon", `${origin}/png-icon`);

  expect(shown).toMatch(/^data:image\/png;base64,/);
  expect(shown!.length).toBeLessThanOrEqual(FAVICON_MAX_LENGTH);
  expect(await sizeOf(shown!)).toEqual({ width: 32, height: 32 });
});

it("keeps a large SVG favicon, scaled down to 32 × 32 px, for a closed pinned tab", async () => {
  const shown = await closedFaviconOf("SVG icon", `${origin}/svg-icon`);

  expect(shown).toMatch(/^data:image\/png;base64,/);
  expect(await sizeOf(shown!)).toEqual({ width: 32, height: 32 });
});

it("keeps a 192 px ICO favicon, scaled down to 32 × 32 px, for a closed pinned tab", async () => {
  const shown = await closedFaviconOf("ICO icon", `${origin}/ico-icon`);

  expect(shown).toMatch(/^data:image\/png;base64,/);
  expect(await sizeOf(shown!)).toEqual({ width: 32, height: 32 });
});
