import { afterAll, beforeAll, expect, it } from "vitest";
import { startFirefox, type Firefox, type Page } from "./harness";

// The undo of Firefox's Remove across Spaces (ARC-74, choice 27 of
// docs/design/sidebar.md): with a page pinned in two Spaces, Cmd+D opens Edit
// bookmark, whose Remove deletes the page's bookmark in both Spaces. The
// sidebar's undo bar brings both back, the closed one too.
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
const bookmarkIn = (folderId: string) =>
  sidebar.evaluate<{ id: string }>(
    `browser.bookmarks.create({ parentId: ${JSON.stringify(folderId)}, title: "Blank", url: ${JSON.stringify(PAGE)} })`,
  );
const foldersOfPage = async () =>
  (
    await sidebar.evaluate<{ parentId: string }[]>(
      `browser.bookmarks.search({ url: ${JSON.stringify(PAGE)} })`,
    )
  )
    .map((b) => b.parentId)
    .sort();
const openEntries = async () =>
  (
    (await firefox.sendToCore({ type: "pinnedTree" })) as {
      children: { open: boolean }[];
    }
  ).children.map((c) => c.open);
const count = (selector: string) =>
  sidebar.evaluate<number>(
    `document.querySelectorAll(${JSON.stringify(selector)}).length`,
  );
const text = (selector: string) =>
  sidebar.evaluate<string | null>(
    `document.querySelector(${JSON.stringify(selector)})?.textContent ?? null`,
  );

it("brings back the page's pinned tab in both Spaces, open and closed, after Firefox's Remove", async () => {
  const work = await createSpace("Work", "blue");
  const home = await createSpace("Home", "green");

  // Pinned and open in Work: what Cmd+D saves, and the core moves into Work's folder.
  await firefox.switchToEmptySpace(work);
  const workTab = await openIn(work);
  await sidebar.evaluate(
    `browser.bookmarks.create({ parentId: "toolbar_____", title: "Blank", url: ${JSON.stringify(PAGE)} })`,
  );
  await expect.poll(openEntries).toEqual([true]);

  // Pinned in Home, as the sidebar's pin makes it, then its tab closed.
  await firefox.switchToEmptySpace(home);
  const homeTab = await openIn(home);
  await bookmarkIn(home.folderId);
  await expect.poll(openEntries).toEqual([true]);
  await sidebar.evaluate(`browser.tabs.remove(${homeTab.id})`);
  await expect.poll(openEntries).toEqual([false]);
  const folders = [work.folderId, home.folderId].sort();
  expect(await foldersOfPage()).toEqual(folders);

  // Back in Work, Cmd+D opens Edit bookmark on the page, and its Remove runs
  // what StarUI runs when the panel closes (browser-places.js): one
  // transaction that removes every bookmark of the URL it found.
  await firefox.sendToCore({ type: "switchSpace", spaceId: work.id });
  await sidebar.evaluate(
    `browser.tabs.update(${workTab.id}, { active: true })`,
  );
  await firefox.pressKey("Ctrl+D");
  await expect
    .poll(() =>
      firefox.runPrivileged<number>(
        `Services.wm.getMostRecentWindow("navigator:browser").StarUI._itemGuids?.length ?? 0`,
      ),
    )
    .toBe(2);
  await firefox.runPrivileged(`(() => {
    const win = Services.wm.getMostRecentWindow("navigator:browser");
    return win.PlacesTransactions.Remove(win.StarUI._itemGuids).transact().then(() => true);
  })()`);
  await expect.poll(foldersOfPage).toEqual([]);
  await expect.poll(() => text(".toast span")).toBe("Unpinned");

  await sidebar.evaluate(
    `(document.querySelector(".toast button").click(), true)`,
  );

  await expect.poll(foldersOfPage).toEqual(folders);
  await expect.poll(openEntries).toEqual([true]);
  await expect.poll(() => count(".tree .entry.open")).toBe(1);
  await firefox.sendToCore({ type: "switchSpace", spaceId: home.id });
  await expect.poll(openEntries).toEqual([false]);
});
