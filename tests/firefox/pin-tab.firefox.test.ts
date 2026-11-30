import { afterAll, beforeAll, expect, it } from "vitest";
import { startFirefox, type Firefox, type Page } from "./harness";

// The sidebar's own pin, in a real Firefox (ARC-73, choices 24 and 25): a
// temporary tab dragged into the pinned tabs, or pinned with Pin tab in its
// menu, becomes a bookmark at that place in the Space's folder, and the same
// tab, never reloaded, becomes its pinned tab.
let firefox: Firefox;
let sidebar: Page;

beforeAll(async () => {
  firefox = await startFirefox();
  sidebar = await firefox.openSidebarPage();
});

afterAll(() => firefox?.close());

interface Space {
  id: string;
  containerId: string;
  folderId: string;
}

interface TreeEntry {
  id: string;
  title: string;
  url?: string;
  tabId?: number;
  children?: TreeEntry[];
}

const create = (parentId: string, title: string, url?: string) =>
  sidebar.evaluate<{ id: string }>(`browser.bookmarks.create(${JSON.stringify({ parentId, title, ...(url && { url }) })})`);
const childrenOf = (folderId: string) =>
  sidebar.evaluate<{ title: string; url?: string }[]>(
    `browser.bookmarks.getChildren(${JSON.stringify(folderId)}).then((c) => c.map((n) => ({ title: n.title, url: n.url })))`,
  );
const tree = async () => ((await firefox.sendToCore({ type: "pinnedTree" })) as { children: TreeEntry[] }).children;
const temporaryTabIds = async () => ((await firefox.sendToCore({ type: "temporaryTabs" })) as { id: number }[]).map((t) => t.id);

/** Opens a temporary tab in the Space and starts counting the times it loads, which a reload would. */
async function temporaryTab(space: Space, url: string): Promise<{ id: number; index: number }> {
  const tab = await sidebar.evaluate<{ id: number; index: number }>(`(async () => {
    const tab = await browser.tabs.create({ url: ${JSON.stringify(url)}, cookieStoreId: ${JSON.stringify(space.containerId)}, active: true });
    return { id: tab.id, index: tab.index };
  })()`);
  await expect.poll(temporaryTabIds).toContain(tab.id);
  await expect.poll(() => sidebar.evaluate(`document.querySelectorAll("[data-tab='${tab.id}']").length`)).toBe(1);
  // Counts only once the tab has loaded its page: it shows about:blank first, complete, then loads the URL.
  await expect
    .poll(() => sidebar.evaluate(`browser.tabs.get(${tab.id}).then((t) => [t.url, t.status])`))
    .toEqual([url, "complete"]);
  await sidebar.evaluate(`(() => {
    window.loads ??= {};
    window.loads[${tab.id}] = 0;
    browser.tabs.onUpdated.addListener((id, change) => { if (id === ${tab.id} && change.status === "loading") window.loads[id]++; });
    return true;
  })()`);
  return tab;
}

const loads = (tabId: number) => sidebar.evaluate<number>(`window.loads[${tabId}]`);
const tabNow = (id: number) =>
  sidebar.evaluate<{ id: number; index: number; url: string; cookieStoreId: string }>(`browser.tabs.get(${id})`);

/** Drags a temporary tab's row onto a pinned row, `share` of the way down it, with the events Firefox fires. */
const dragTab = (tabId: number, to: string, share: number) =>
  sidebar.evaluate(`(() => {
    const source = document.querySelector("[data-tab='${tabId}'] > .row");
    const target = document.querySelector("[data-id='${to}'] > .row");
    const box = target.getBoundingClientRect();
    const clientY = box.top + box.height * ${share};
    const dataTransfer = new DataTransfer();
    const fire = (element, type) =>
      element.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, clientX: box.left + 20, clientY, dataTransfer }));
    fire(source, "dragstart");
    fire(target, "dragenter");
    fire(target, "dragover");
    fire(target, "drop");
    fire(source, "dragend");
    return true;
  })()`);

let space: Space;

it("pins a temporary tab dragged between two pinned tabs there, as the same tab, without a reload", async () => {
  space = (await firefox.sendToCore({ type: "createSpace", name: "Work", color: "blue" })) as Space;
  await firefox.switchToEmptySpace(space);
  await create(space.folderId, "Mail", "about:blank#mail");
  const calendar = (await create(space.folderId, "Calendar", "about:blank#calendar")).id;
  await expect.poll(() => sidebar.evaluate(`document.querySelectorAll("[data-id='${calendar}']").length`)).toBe(1);
  const tab = await temporaryTab(space, "about:blank#club");

  await dragTab(tab.id, calendar, 0.2);

  await expect.poll(() => childrenOf(space.folderId)).toEqual([
    { title: "Mail", url: "about:blank#mail" },
    expect.objectContaining({ url: "about:blank#club" }),
    { title: "Calendar", url: "about:blank#calendar" },
  ]);
  await expect.poll(async () => (await tree())[1]?.tabId).toBe(tab.id);
  expect(await temporaryTabIds()).not.toContain(tab.id);
  expect(await tabNow(tab.id)).toMatchObject({ index: tab.index, url: "about:blank#club", cookieStoreId: space.containerId });
  expect(await loads(tab.id)).toBe(0);
});

it("pins a temporary tab with Pin tab in its menu at the end of the Space, without a reload", async () => {
  const tab = await temporaryTab(space, "about:blank#notes");

  await sidebar.evaluate(`(async () => {
    const row = document.querySelector("[data-tab='${tab.id}'] > .row");
    row.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: 20, clientY: 300 }));
    await new Promise((done) => setTimeout(done, 50));
    [...document.querySelectorAll("[role=menuitem]")].find((i) => i.firstChild.textContent === "Pin tab").click();
    return true;
  })()`);

  await expect.poll(async () => (await childrenOf(space.folderId)).at(-1)?.url).toBe("about:blank#notes");
  await expect.poll(async () => (await tree()).at(-1)?.tabId).toBe(tab.id);
  expect(await temporaryTabIds()).not.toContain(tab.id);
  expect(await tabNow(tab.id)).toMatchObject({ index: tab.index, url: "about:blank#notes" });
  expect(await loads(tab.id)).toBe(0);
});
