import { afterAll, beforeAll, expect, it } from "vitest";
import { startFirefox, type Firefox, type Page } from "./harness";

// What Firefox's Cmd+D does on a page that is pinned in another Space already
// (ARC-67, wish 4). The findings behind choice 26 of the sidebar proposal (docs/design/sidebar.md):
// Cmd+D looks the URL up in every folder, so it opens "Edit bookmark" on the
// other Space's bookmark and saves no new one; the extension never hears of
// it and the tab stays temporary. With the page pinned in both Spaces, the
// panel's Remove deletes both bookmarks: StarUI removes every bookmark of the
// URL it fetched when it opened (browser-places.js, `_itemGuids`). CI runs this on Firefox ESR 140 and
// the pinned release, so both keep these findings true.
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

let work: Space;
let home: Space;
let workEntry: string;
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

it("sets the panel's Remove to delete the page's bookmark in every Space", async () => {
  // A second bookmark of the page in Home, as a pin from the sidebar would make it.
  const homeEntry = (
    await sidebar.evaluate<{ id: string }>(
      `browser.bookmarks.create({ parentId: ${JSON.stringify(home.folderId)}, title: "Blank", url: ${JSON.stringify(PAGE)} })`,
    )
  ).id;
  await expect.poll(entryIds).toEqual([homeEntry]);

  await firefox.pressKey("Ctrl+D");

  await expect
    .poll(async () => [...((await panel()).removes ?? [])].sort())
    .toEqual([workEntry, homeEntry].sort());
});
