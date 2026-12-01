import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, expect, it } from "vitest";
import { startFirefox, type Firefox, type Page } from "./harness";

// ARC-102 in a real Firefox: Firefox's Remove on one page of a pinned split
// pair, which bookmarks.remove does as the Edit bookmark panel does, unpins
// that page alone; the undo bar brings it back, and the pair with it.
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
        `<body><a id="link" href="/right" style="font-size: 40px">Right page</a></body></html>`,
    );
  });
  await new Promise<void>((listening) => server.listen(0, "127.0.0.1", listening));
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  firefox = await startFirefox();
  sidebar = await firefox.openSidebarPage();
  space = (await firefox.sendToCore({ type: "createSpace", name: "Pairs", color: "blue" })) as typeof space;
  await firefox.switchToEmptySpace(space);
  await firefox.sendToCore({ type: "setExperimental", on: true });
});

afterAll(async () => {
  await firefox?.close();
  server?.close();
});

/** Runs a script in the sidebar page with `drawn`, which waits for the element the sidebar draws next. */
const inSidebar = (body: string) =>
  sidebar.evaluate(`(async () => {
    const drawn = async (find) => {
      for (let tries = 0; tries < 150; tries++) {
        const element = find();
        if (element) return element;
        await new Promise((done) => setTimeout(done, 20));
      }
      throw new Error("The sidebar did not draw " + find);
    };
    const menuItem = (label) => drawn(() => [...document.querySelectorAll("[role=menuitem]")].find((i) => i.firstChild.textContent === label));
    const rightClick = (element) =>
      element.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: 20, clientY: 40 }));
    ${body}
    return true;
  })()`);

/** The id of the tab that shows the URL, if any. */
const tabOf = async (url: string) =>
  (await sidebar.evaluate<{ id: number; url: string }[]>(`browser.tabs.query({})`)).find((tab) => tab.url === url)?.id;

const folders = () =>
  sidebar.evaluate<{ id: string; title: string; urls: string[] }[]>(
    `browser.bookmarks.getSubTree(${JSON.stringify(space.folderId)}).then(([root]) =>
      (root.children ?? []).filter((n) => n.type === "folder").map((n) => ({ id: n.id, title: n.title, urls: n.children.map((c) => c.url) })))`,
  );

const rowTitles = () =>
  sidebar.evaluate<string[]>(`[...document.querySelectorAll(".tree [role=treeitem] .title")].map((t) => t.textContent)`);

it("unpins one page of a pinned pair when its bookmark is removed, and the undo bar brings the pair back", async () => {
  const left = `${origin}/left`;
  const right = `${origin}/right`;
  const page = await firefox.openTabIn(left, space.containerId);
  await sidebar.evaluate(`browser.windows.create({ tabId: ${await tabOf(left)} }).then(() => true)`);
  await page.click("#link", { alt: true });
  await expect.poll(() => tabOf(right)).toBeDefined();
  const rightTab = (await tabOf(right))!;
  const { pairId } = (await firefox.sendToCore({ type: "pinSplitPair", tabId: rightTab })) as { pairId: string };
  await expect.poll(folders).toEqual([{ id: pairId, title: "◫ /left + /right", urls: [left, right] }]);
  const rightId = await sidebar.evaluate<string>(
    `browser.bookmarks.getChildren(${JSON.stringify(pairId)}).then((nodes) => nodes[1].id)`,
  );

  await sidebar.evaluate(`browser.bookmarks.remove(${JSON.stringify(rightId)}).then(() => true)`);

  // Only that bookmark is gone; the folder keeps its name, and shows it without the sign.
  await expect.poll(folders).toEqual([{ id: pairId, title: "◫ /left + /right", urls: [left] }]);
  await expect.poll(rowTitles).toEqual(["/left + /right", "/left"]);
  await expect
    .poll(() => sidebar.evaluate(`document.querySelector("[data-tab='${rightTab}']") !== null`))
    .toBe(true);
  await expect
    .poll(() => sidebar.evaluate(`document.querySelector(".toast")?.textContent ?? ""`))
    .toContain("Unpinned");

  await inSidebar(`
    (await drawn(() => [...document.querySelectorAll(".toast button")].find((b) => b.textContent === "Undo"))).click();
  `);

  await expect.poll(folders).toEqual([{ id: pairId, title: "◫ /left + /right", urls: [left, right] }]);
  await expect.poll(rowTitles).toEqual(["/left + /right"]);
  await expect
    .poll(() => sidebar.evaluate(`document.querySelector("[data-tab='${rightTab}']") !== null`))
    .toBe(false);
});
