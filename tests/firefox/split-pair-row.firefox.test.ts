import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, expect, it } from "vitest";
import { startFirefox, type Firefox, type Page } from "./harness";

// ARC-96 in a real Firefox: a split pair pinned from a temporary tab's menu
// with Pin split pair, renamed in place with F2, and unpinned from its own
// menu with Unpin split pair, then brought back with the undo bar.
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

it("pins a split pair from the tab menu, renames it with F2, and unpins it with undo", async () => {
  const left = `${origin}/left`;
  const right = `${origin}/right`;
  const page = await firefox.openTabIn(left, space.containerId);
  // The left page in a window of its own, where it is the tab the click reaches.
  await sidebar.evaluate(`browser.windows.create({ tabId: ${await tabOf(left)} }).then(() => true)`);
  await page.click("#link", { alt: true });
  await expect.poll(() => tabOf(right)).toBeDefined();
  const tabId = (await tabOf(right))!;

  // The right page is a temporary tab of the Space: its menu offers Pin split pair.
  await inSidebar(`
    rightClick(await drawn(() => document.querySelector("[data-tab='${tabId}'] > .row")));
    (await menuItem("Pin split pair")).click();
  `);

  await expect.poll(folders).toEqual([{ id: expect.any(String), title: "◫ /left + /right", urls: [left, right] }]);
  const [{ id: pairId }] = await folders();
  await expect
    .poll(() => sidebar.evaluate(`document.querySelector("[data-id='${pairId}'] .title")?.textContent ?? null`))
    .toBe("/left + /right");

  await inSidebar(`
    const item = await drawn(() => document.querySelector("[role=treeitem][data-id='${pairId}']"));
    item.focus();
    item.dispatchEvent(new KeyboardEvent("keydown", { key: "F2", bubbles: true, cancelable: true }));
    const field = await drawn(() => document.querySelector("input.inline-field"));
    field.value = "Reading";
    field.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
  `);

  await expect.poll(async () => (await folders()).map((f) => f.title)).toEqual(["◫ Reading"]);

  await inSidebar(`
    rightClick(await drawn(() => document.querySelector("[data-id='${pairId}'] > .row")));
    (await menuItem("Unpin split pair")).click();
  `);

  await expect.poll(folders).toEqual([]);

  await inSidebar(`
    (await drawn(() => [...document.querySelectorAll(".toast button")].find((b) => b.textContent === "Undo"))).click();
  `);

  await expect.poll(folders).toEqual([{ id: expect.any(String), title: "◫ Reading", urls: [left, right] }]);
  await expect
    .poll(() => sidebar.evaluate(`document.querySelector(".tree [role=treeitem] .title")?.textContent ?? null`))
    .toBe("Reading");
});
