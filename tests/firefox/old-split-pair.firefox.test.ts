import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, expect, it } from "vitest";
import { startFirefox, type Firefox, type Page } from "./harness";

// ARC-121 in a real Firefox: the owner dropped split pairs. With the
// experimental switch on, as an older version left it, a folder that was a
// pinned split pair ("◫ A + B") shows as an ordinary folder with its two
// pinned tabs, and Option+click on a link is Firefox's own again.
let firefox: Firefox;
let sidebar: Page;
let server: Server;
let origin: string;
let space: { id: string; containerId: string; folderId: string };

beforeAll(async () => {
  server = createServer((request, response) => {
    response.setHeader("Content-Type", "text/html");
    response.end(
      `<!doctype html><html><head><title>${request.url}</title></head>` +
        `<body><a id="link" href="/linked" style="font-size: 40px">Linked page</a></body></html>`,
    );
  });
  await new Promise<void>((listening) => server.listen(0, "127.0.0.1", listening));
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  firefox = await startFirefox();
  sidebar = await firefox.openSidebarPage();
  space = (await firefox.sendToCore({ type: "createSpace", name: "Old pairs", color: "blue" })) as typeof space;
  await firefox.switchToEmptySpace(space);
  await firefox.sendToCore({ type: "setExperimental", on: true });
});

afterAll(async () => {
  await firefox?.close();
  server?.close();
});

it("shows an old split pair's folder as an ordinary folder with its two pinned tabs", async () => {
  const folderId = await sidebar.evaluate<string>(
    `(async () => {
      const folder = await browser.bookmarks.create({ parentId: ${JSON.stringify(space.folderId)}, title: "◫ A + B" });
      await browser.bookmarks.create({ parentId: folder.id, title: "A", url: "https://a.example/" });
      await browser.bookmarks.create({ parentId: folder.id, title: "B", url: "https://b.example/" });
      return folder.id;
    })()`,
  );

  const row = (selector: string) => `document.querySelector("[data-id='${folderId}']${selector}")`;
  await expect.poll(() => sidebar.evaluate(`${row(".folder")} !== null`), { timeout: 5_000 }).toBe(true);
  expect(await sidebar.evaluate(`${row(" > .row .title")}.textContent`)).toBe("◫ A + B");
  expect(await sidebar.evaluate(`${row(" > .row .folder-icon")} !== null`)).toBe(true);
  expect(
    await sidebar.evaluate(`[...${row(" > ul")}.querySelectorAll(":scope > li .title")].map((t) => t.textContent)`),
  ).toEqual(["A", "B"]);
});

it("leaves Option+click on a link to Firefox", async () => {
  const windows = () => sidebar.evaluate<number>(`browser.windows.getAll().then((all) => all.length)`);
  const page = await firefox.openTabIn(`${origin}/page`, space.containerId);
  const before = await windows();

  await page.click("#link", { alt: true });
  await new Promise((resolve) => setTimeout(resolve, 1000));

  expect(await page.evaluate("location.pathname")).toBe("/page");
  expect(await windows()).toBe(before);
  expect(await sidebar.evaluate(`browser.scripting.getRegisteredContentScripts().then((s) => s.map((c) => c.id))`)).not.toContain(
    "split-click",
  );
});
