import { afterAll, beforeAll, expect, it } from "vitest";
import { startFirefox, type Firefox, type Page } from "./harness";

// The unpin undo bar in a real Firefox (ARC-46): removing a pinned entry's
// bookmark reports the unpin over the sidebar port, the sidebar shows the
// bar, and its Undo pins the tab again.
let firefox: Firefox;
let sidebar: Page;

beforeAll(async () => {
  firefox = await startFirefox();
  sidebar = await firefox.openSidebarPage();
});

afterAll(() => firefox?.close());

const count = (selector: string) => sidebar.evaluate<number>(`document.querySelectorAll(${JSON.stringify(selector)}).length`);
const text = (selector: string) =>
  sidebar.evaluate<string | null>(`document.querySelector(${JSON.stringify(selector)})?.textContent ?? null`);

it("shows the undo bar after an unpin, and pins the tab again on Undo", async () => {
  const space = (await firefox.sendToCore({ type: "createSpace", name: "Work", color: "blue" })) as {
    id: string;
    containerId: string;
  };
  await firefox.sendToCore({ type: "switchSpace", spaceId: space.id });
  const tab = await sidebar.evaluate<{ id: number }>(
    `browser.tabs.create({ url: "about:blank", cookieStoreId: ${JSON.stringify(space.containerId)}, active: true })`,
  );
  await expect.poll(() => count(`[data-tab='${tab.id}']`)).toBe(1);
  // What Firefox's Cmd+D saves; the core moves it into the Space's folder.
  const bookmark = await sidebar.evaluate<{ id: string }>(
    `browser.bookmarks.create({ parentId: "toolbar_____", title: "Blank", url: "about:blank" })`,
  );
  await expect.poll(() => count(`[data-id='${bookmark.id}'].open`)).toBe(1);

  await sidebar.evaluate(`browser.bookmarks.remove(${JSON.stringify(bookmark.id)})`);

  await expect.poll(() => text(".toast span")).toBe("Unpinned");
  // The report comes at once; the state with the tab among the temporary tabs follows.
  await expect.poll(() => count(`[data-tab='${tab.id}']`)).toBe(1);

  await sidebar.evaluate(`(document.querySelector(".toast button").click(), true)`);

  await expect.poll(() => count(".tree .entry.open")).toBe(1);
  await expect.poll(() => count(`[data-tab='${tab.id}']`)).toBe(0);
  expect(await count(".toast")).toBe(0);
});
