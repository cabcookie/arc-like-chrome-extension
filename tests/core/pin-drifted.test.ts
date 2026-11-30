import { describe, expect, it, vi } from "vitest";
import { startCore } from "../../src/core/core";
import { FakeAdapter, reportsTo } from "./fake-browser";

// Bookmarking a drifted pinned tab (ARC-40, ARC-51): the new bookmark becomes
// a new pinned entry and the tab moves to it; the old entry stays, closed.

/** Firefox's Bookmarks Toolbar, where its "Add bookmark" panel saves by default. */
const TOOLBAR = "toolbar_____";
const CALENDAR = "https://calendar.example/";
const NEWS = "https://news.example/today";

/** Lets the core's queued work run. */
const settled = () => new Promise((done) => setTimeout(done, 0));

/** A started core with the Space Work, whose entry "Calendar" is bound to the active tab, which drifted to the news. */
async function drifted() {
  const adapter = new FakeAdapter();
  const { browser } = adapter;
  browser.nodes.set(TOOLBAR, { id: TOOLBAR, parentId: "root________", title: "Bookmarks Toolbar" });
  const core = await startCore(adapter);
  const work = await core.spaces.create({ name: "Work", color: "blue" });
  const tab = browser.tabs.add(CALENDAR, work.containerId);
  await core.spaces.switchTo(work.id);
  browser.tabs.activate(tab.id);
  const calendar = browser.add(TOOLBAR, "Calendar", CALENDAR);
  await expect.poll(() => core.pinned.isBoundTab(tab.id)).toBe(true);
  browser.tabs.navigate(tab.id, NEWS, "News of today");
  await expect.poll(async () => (await core.pinned.tree())?.children[0]).toMatchObject({ id: calendar, drifted: true });
  const sidebar = adapter.connectSidebar();
  await settled();
  return { adapter, browser, core, work, tab, calendar, sidebar };
}

describe("a new bookmark of a drifted bound tab", () => {
  it("moves to the end of the Space's folder as a new entry, and the tab is bound to it", async () => {
    const { browser, core, work, tab, calendar } = await drifted();

    const news = browser.add(TOOLBAR, "News of today", NEWS);

    await expect.poll(() => browser.children(work.folderId).map((n) => n.id)).toEqual([calendar, news]);
    await expect.poll(async () => (await core.pinned.tree())?.children).toMatchObject([
      { id: calendar, open: false, drifted: false },
      { id: news, title: "News of today", open: true, drifted: false },
    ]);
    expect(core.pinned.isBoundTab(tab.id)).toBe(true);
    expect(core.temporaryTabs.list()).toEqual([]);
  });

  it("keeps the tab on its page, without a reload or a second tab", async () => {
    const { adapter, browser, core, tab } = await drifted();
    const navigate = vi.spyOn(adapter.tabs, "navigate");
    const open = vi.spyOn(adapter.tabs, "open");

    const news = browser.add(TOOLBAR, "News of today", NEWS);

    await expect.poll(async () => (await core.pinned.tree())?.children[1]?.id).toBe(news);
    expect(navigate).not.toHaveBeenCalled();
    expect(open).not.toHaveBeenCalled();
    expect([...browser.tabs.open.values()]).toEqual([expect.objectContaining({ id: tab.id, url: NEWS })]);
  });

  it("leaves the old entry's bookmark as it was, and a click opens its page again", async () => {
    const { browser, core, tab, calendar } = await drifted();
    const news = browser.add(TOOLBAR, "News of today", NEWS);
    await expect.poll(async () => (await core.pinned.tree())?.children[1]?.id).toBe(news);

    expect(browser.nodes.get(calendar)).toMatchObject({ title: "Calendar", url: CALENDAR });
    await core.pinned.open(calendar);

    const reopened = [...browser.tabs.open.values()].find((t) => t.id !== tab.id);
    expect(reopened).toMatchObject({ url: CALENDAR });
    expect(core.pinned.isBoundTab(reopened!.id)).toBe(true);
    expect(core.pinned.isBoundTab(tab.id)).toBe(true);
  });

  it("reports the pin to the sidebar", async () => {
    const { browser, tab, sidebar } = await drifted();

    const news = browser.add(TOOLBAR, "News of today", NEWS);

    await expect.poll(() => reportsTo(sidebar)).toEqual([{ type: "pinned", entryId: news, tabId: tab.id }]);
  });

  it("stays where Firefox saved it when it fails the pin filter, and the tab stays with its entry", async () => {
    const { browser, core, tab, calendar } = await drifted();

    const synced = browser.add(TOOLBAR, "News", NEWS, { dateAdded: Date.now() - 60 * 60 * 1000 });
    await settled();
    await settled();

    expect(browser.nodes.get(synced)?.parentId).toBe(TOOLBAR);
    expect((await core.pinned.tree())?.children).toMatchObject([{ id: calendar, open: true, drifted: true }]);
    expect(core.pinned.isBoundTab(tab.id)).toBe(true);
  });
});
