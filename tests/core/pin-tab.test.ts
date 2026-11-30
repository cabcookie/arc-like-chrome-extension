import { describe, expect, it } from "vitest";
import { pinnedStarted } from "./pinned-started";

// ARC-73, choices 24 to 26 of the mock-up approved in ARC-70: the sidebar's
// own pin. A temporary tab dragged up, or pinned with Pin tab, becomes a new
// bookmark of its page at the place it lands in the active Space's folder,
// and the core binds the tab to it directly: no reload, no new tab.

async function withTemporaryTab(url = "https://docs.example/guide", title = "Guide") {
  const setup = await pinnedStarted();
  const tab = setup.browser.tabs.add(url, setup.space.containerId);
  setup.browser.tabs.navigate(tab.id, url, title);
  return { ...setup, tab };
}

const childIds = (browser: { children(id: string): { id: string }[] }, folderId: string) =>
  browser.children(folderId).map((n) => n.id);

describe("pinning a temporary tab with the sidebar's own pin", () => {
  it("makes a bookmark of its page, with its title, at the end of the Space's folder, and binds the tab", async () => {
    const { pinned, browser, space, add, tab } = await withTemporaryTab();
    const older = add("Older", "https://older.example/");

    const { entryId } = await pinned.pinTab(tab.id);

    expect(childIds(browser, space.folderId)).toEqual([older, entryId]);
    expect(browser.nodes.get(entryId)).toMatchObject({ title: "Guide", url: "https://docs.example/guide" });
    expect(pinned.isBoundTab(tab.id)).toBe(true);
  });

  it("puts it at the index in the folder the drop names", async () => {
    const { pinned, browser, add, tab } = await withTemporaryTab();
    const projects = add("Projects");
    const first = add("First", "https://first.example/", projects);
    const second = add("Second", "https://second.example/", projects);

    const { entryId } = await pinned.pinTab(tab.id, { parentId: projects, index: 1 });

    expect(childIds(browser, projects)).toEqual([first, entryId, second]);
  });

  it("keeps the tab as it is: the same tab, on its page, not reloaded", async () => {
    const { pinned, browser, tab } = await withTemporaryTab();
    const tabsBefore = [...browser.tabs.open.keys()];

    await pinned.pinTab(tab.id);

    expect([...browser.tabs.open.keys()]).toEqual(tabsBefore);
    expect(browser.tabs.open.get(tab.id)?.url).toBe("https://docs.example/guide");
    expect(browser.tabList.reloaded).toEqual([]);
  });

  it("binds this tab, not the active tab, even when the active tab shows the same page", async () => {
    const { pinned, browser, space, tab } = await withTemporaryTab();
    const active = browser.tabs.add("https://docs.example/guide", space.containerId);
    browser.tabs.activate(active.id);

    await pinned.pinTab(tab.id);
    await pinned.tree();

    expect(pinned.isBoundTab(tab.id)).toBe(true);
    expect(pinned.isBoundTab(active.id)).toBe(false);
  });

  it("makes a new bookmark in the active Space even when another Space has pinned the page", async () => {
    const { pinned, browser, spaces, space, tab } = await withTemporaryTab();
    const other = await spaces.create({ name: "Private", color: "green" });
    await spaces.switchTo(space.id);
    const there = browser.add(other.folderId, "Docs", "https://docs.example/guide");

    const { entryId } = await pinned.pinTab(tab.id);

    expect(entryId).not.toBe(there);
    expect(browser.nodes.get(entryId)?.parentId).toBe(space.folderId);
    expect(browser.nodes.get(there)?.parentId).toBe(other.folderId);
  });

  it("refuses a tab that is bound already, one in another Space's container, and a place outside the Space", async () => {
    const { pinned, browser, spaces, space, add, tab } = await withTemporaryTab();
    const other = await spaces.create({ name: "Private", color: "green" });
    await spaces.switchTo(space.id);
    const elsewhere = browser.tabs.add("https://mail.example/", other.containerId);
    const outside = add("Outside", undefined, other.folderId);
    const before = browser.nodes.size;

    await expect(pinned.pinTab(elsewhere.id)).rejects.toThrow();
    await expect(pinned.pinTab(tab.id, { parentId: outside, index: 0 })).rejects.toThrow();
    expect(browser.nodes.size).toBe(before);

    await pinned.pinTab(tab.id);
    await expect(pinned.pinTab(tab.id)).rejects.toThrow();
    expect(browser.nodes.size).toBe(before + 1);
  });
});
