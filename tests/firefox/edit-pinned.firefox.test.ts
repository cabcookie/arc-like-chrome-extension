import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, expect, it } from "vitest";
import { startFirefox, type Firefox, type Page } from "./harness";

// Editing a pinned tab in a real Firefox (ARC-72, choices 22 and 23 of the
// mock-up approved in ARC-70): the Edit pinned tab card gives an open pinned
// tab a new name and address. Firefox's bookmark changes, the open tab stays
// on its page without reloading, and the pinned tab shows as drifted.
let firefox: Firefox;
let sidebar: Page;
let server: Server;
let origin: string;
/** How often each path was asked for: a reload asks the server again. */
const requests = new Map<string, number>();

beforeAll(async () => {
  // The pinned page comes from this server, not about:blank: a new tab's own
  // loads of about:blank go on after tabs.create answers (in Firefox ESR 140),
  // so no event would tell the test that the tab has settled on its page.
  server = createServer((request, response) => {
    const path = new URL(request.url ?? "/", "http://x").pathname;
    requests.set(path, (requests.get(path) ?? 0) + 1);
    response.setHeader("Content-Type", "text/html");
    response.setHeader("Cache-Control", "no-store");
    response.end("<!doctype html><title>Week</title>");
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

interface Space {
  id: string;
  containerId: string;
  folderId: string;
}

interface Tab {
  id: number;
  url: string;
}

const pinnedEntry = async () =>
  ((await firefox.sendToCore({ type: "pinnedTree" })) as { children: Record<string, unknown>[] }).children[0];

it("edits an open pinned tab's address, which leaves the tab on its page, drifted, without a reload", async () => {
  const space = (await firefox.sendToCore({ type: "createSpace", name: "Edit", color: "blue" })) as Space;
  await firefox.switchToEmptySpace(space);
  const page = `${origin}/week`;
  const entry = await sidebar.evaluate<{ id: string }>(
    `browser.bookmarks.create({ parentId: ${JSON.stringify(space.folderId)}, title: "Week", url: ${JSON.stringify(page)} })`,
  );
  await firefox.sendToCore({ type: "openEntry", entryId: entry.id });
  const [bound] = await sidebar.evaluate<Tab[]>(
    `browser.tabs.query({ cookieStoreId: ${JSON.stringify(space.containerId)} })`,
  );
  await expect.poll(() => sidebar.evaluate(`document.querySelectorAll("[data-id='${entry.id}']").length`)).toBe(1);
  // The tab has loaded its page: its loads before this one are over.
  await expect
    .poll(() => sidebar.evaluate<Tab>(`browser.tabs.get(${bound!.id})`), { timeout: 5000 })
    .toMatchObject({ url: page, status: "complete" });
  expect(requests.get("/week")).toBe(1);

  // Counts every load the tab starts from here on.
  await sidebar.evaluate(`(() => {
    window.loads = 0;
    browser.tabs.onUpdated.addListener((id, change) => {
      if (id === ${bound!.id} && change.status === "loading") window.loads++;
    });
    return true;
  })()`);

  await sidebar.evaluate(`(async () => {
    // Waits for the element the sidebar draws next, rather than for a fixed time.
    const drawn = async (find) => {
      for (let tries = 0; tries < 100; tries++) {
        const element = find();
        if (element) return element;
        await new Promise((done) => setTimeout(done, 20));
      }
      throw new Error("The sidebar did not draw " + find);
    };
    const row = document.querySelector("[data-id='${entry.id}'] > .row");
    row.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: 20, clientY: 40 }));
    (await drawn(() => [...document.querySelectorAll("[role=menuitem]")].find((i) => i.firstChild.textContent === "Edit pinned tab…"))).click();
    const name = await drawn(() => document.querySelector("[role=dialog] input[aria-label='Name']"));
    name.value = "Calendar";
    const address = await drawn(() => document.querySelector("[role=dialog] input[aria-label='Address']"));
    address.value = "calendar.example.org/week";
    address.dispatchEvent(new Event("input", { bubbles: true }));
    (await drawn(() => [...document.querySelectorAll("[role=dialog] button")].find((b) => b.textContent === "Save" && !b.disabled))).click();
    return true;
  })()`);

  await expect
    .poll(() => sidebar.evaluate(`browser.bookmarks.get(${JSON.stringify(entry.id)})`))
    .toEqual([expect.objectContaining({ id: entry.id, title: "Calendar", url: "https://calendar.example.org/week" })]);
  await expect.poll(pinnedEntry).toMatchObject({
    id: entry.id,
    title: "Calendar",
    url: "https://calendar.example.org/week",
    open: true,
    drifted: true,
    current: { url: page },
  });
  expect(await sidebar.evaluate<Tab>(`browser.tabs.get(${bound!.id})`)).toMatchObject({ url: page });
  expect(await sidebar.evaluate(`window.loads`)).toBe(0);
  expect(requests.get("/week")).toBe(1);
  await expect
    .poll(() => sidebar.evaluate(`document.querySelectorAll("[data-id='${entry.id}'] button[title='Back to the pinned page']").length`))
    .toBe(1);
});
