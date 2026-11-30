import { afterAll, beforeAll, expect, it } from "vitest";
import { startFirefox, type Firefox, type Page } from "./harness";

// One page pinned in two Spaces (choice 26 of the sidebar proposal,
// docs/design/sidebar.md). Firefox's Cmd+D looks the URL up in every folder,
// so on a page another Space has pinned it opens "Edit bookmark" on that
// bookmark and saves no new one; the extension never hears of it and the tab
// stays temporary (ARC-67). The sidebar's own Pin tab pins it here all the
// same (ARC-73): a new bookmark in this Space's folder, and each Space's
// pinned tab opens in its own container. With the page pinned in both
// Spaces, the panel's Remove deletes both bookmarks: StarUI removes every
// bookmark of the URL it fetched when it opened (browser-places.js,
// `_itemGuids`). CI runs this on Firefox ESR 140 and the pinned release, so
// both keep these findings true.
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

const PAGE = "about:blank";

const createSpace = (name: string, color: string) =>
  firefox.sendToCore({ type: "createSpace", name, color }) as Promise<Space>;
const openIn = (space: Space) =>
  sidebar.evaluate<{ id: number }>(
    `browser.tabs.create({ url: ${JSON.stringify(PAGE)}, cookieStoreId: ${JSON.stringify(space.containerId)}, active: true })`,
  );
const bookmarksOfPage = () =>
  sidebar.evaluate<{ id: string; parentId: string }[]>(
    `browser.bookmarks.search({ url: ${JSON.stringify(PAGE)} })`,
  );
const temporaryTabIds = async () =>
  (
    (await firefox.sendToCore({ type: "temporaryTabs" })) as { id: number }[]
  ).map((t) => t.id);
const entryIds = async () =>
  (
    (await firefox.sendToCore({ type: "pinnedTree" })) as {
      children: { id: string }[];
    }
  ).children.map((c) => c.id);

/**
 * What Firefox's Edit bookmark panel was set up to show: its heading, and the
 * bookmarks its Remove button deletes. Headless Firefox has no star button to
 * anchor the panel to, so it never shows; Cmd+D has set it up by then.
 */
const panel = () =>
  firefox.runPrivileged<{
    title: string | null;
    removes: string[] | null;
  }>(`(() => {
    const win = Services.wm.getMostRecentWindow("navigator:browser");
    return {
      title: win.document.getElementById("editBookmarkPanelTitle").getAttribute("data-l10n-id"),
      removes: win.StarUI._itemGuids,
    };
  })()`);

/** Pins a temporary tab with Pin tab in its menu in the sidebar, as the user would. */
const pinTab = (tabId: number) =>
  sidebar.evaluate(`(async () => {
    const drawn = () => new Promise((done) => setTimeout(done, 50));
    while (!document.querySelector("[data-tab='${tabId}'] > .row")) await drawn();
    const row = document.querySelector("[data-tab='${tabId}'] > .row");
    row.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: 20, clientY: 300 }));
    await drawn();
    [...document.querySelectorAll("[role=menuitem]")].find((i) => i.firstChild.textContent === "Pin tab").click();
    return true;
  })()`);

const containerOf = (tabId: number) => sidebar.evaluate<string>(`browser.tabs.get(${tabId}).then((tab) => tab.cookieStoreId)`);

let work: Space;
let home: Space;
let workEntry: string;
let homeEntry: string;
let homeTab: number;

it("opens Edit bookmark on the other Space's bookmark, saves none, and the tab stays temporary", async () => {
  work = await createSpace("Work", "blue");
  home = await createSpace("Home", "green");
  await firefox.switchToEmptySpace(work);
  await openIn(work);
  // What Cmd+D saves in Work, where the page is not bookmarked yet.
  workEntry = (
    await sidebar.evaluate<{ id: string }>(
      `browser.bookmarks.create({ parentId: "toolbar_____", title: "Blank", url: ${JSON.stringify(PAGE)} })`,
    )
  ).id;
  await expect.poll(entryIds).toEqual([workEntry]);

  await firefox.switchToEmptySpace(home);
  homeTab = (await openIn(home)).id;
  await expect.poll(temporaryTabIds).toEqual([homeTab]);

  await firefox.pressKey("Ctrl+D");

  await expect
    .poll(panel)
    .toEqual({ title: "bookmarks-edit-bookmark", removes: [workEntry] });
  // Give a stray bookmark time to arrive and be pinned: none does.
  await new Promise((resolve) => setTimeout(resolve, 500));
  expect(await bookmarksOfPage()).toEqual([
    expect.objectContaining({ id: workEntry, parentId: work.folderId }),
  ]);
  expect(await entryIds()).toEqual([]);
  expect(await temporaryTabIds()).toEqual([homeTab]);
});

it("pins the page in this Space too with Pin tab, as a new bookmark in its folder", async () => {
  await pinTab(homeTab);

  await expect.poll(async () => (await bookmarksOfPage()).length).toBe(2);
  const pages = await bookmarksOfPage();
  expect(pages).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ id: workEntry, parentId: work.folderId }),
      expect.objectContaining({ parentId: home.folderId }),
    ]),
  );
  homeEntry = pages.find((page) => page.parentId === home.folderId)!.id;
  await expect.poll(entryIds).toEqual([homeEntry]);
  expect(await temporaryTabIds()).toEqual([]);
});

it("opens each Space's pinned tab in its own container", async () => {
  const boundTab = async () =>
    ((await firefox.sendToCore({ type: "pinnedTree" })) as { children: { tabId?: number }[] }).children[0]?.tabId;
  expect(await boundTab()).toBe(homeTab);
  expect(await containerOf(homeTab)).toBe(home.containerId);

  await firefox.sendToCore({ type: "switchSpace", spaceId: work.id });
  await expect.poll(entryIds).toEqual([workEntry]);
  await firefox.sendToCore({ type: "openEntry", entryId: workEntry });
  await expect.poll(boundTab).toBeDefined();

  expect(await containerOf((await boundTab())!)).toBe(work.containerId);
});

it("sets the panel's Remove to delete the page's bookmark in every Space", async () => {
  await firefox.sendToCore({ type: "switchSpace", spaceId: home.id });
  await sidebar.evaluate(`browser.tabs.update(${homeTab}, { active: true })`);

  await firefox.pressKey("Ctrl+D");

  await expect
    .poll(async () => [...((await panel()).removes ?? [])].sort())
    .toEqual([workEntry, homeEntry].sort());
});
