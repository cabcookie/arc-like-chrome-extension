import { describe, expect, it } from "vitest";
import { startCore } from "../../src/core/core";
import { FakeAdapter, OTHER_BOOKMARKS, reportsTo } from "./fake-browser";

// Pinning with Firefox's own bookmark (requirement 3, ARC-13, ARC-37): a new
// bookmark of the active tab moves into its Space's folder and binds the tab.

/** Firefox's Bookmarks Toolbar, where its "Add bookmark" panel saves by default. */
const TOOLBAR = "toolbar_____";

/** A started core with the Spaces Work (active) and Home, and an active temporary tab in Work. */
async function withTab(url = "https://docs.example/guide", options: { private?: boolean } = {}) {
  const adapter = new FakeAdapter();
  const { browser } = adapter;
  browser.nodes.set(TOOLBAR, { id: TOOLBAR, parentId: "root________", title: "Bookmarks Toolbar" });
  const core = await startCore(adapter);
  const work = await core.spaces.create({ name: "Work", color: "blue" });
  // The tab opens before the switch, which would else open a new tab in the
  // empty Space (ARC-39).
  const tab = browser.tabs.add(url, work.containerId, options);
  // The core starts with "Personal"; the test works in its own Space.
  await core.spaces.switchTo(work.id);
  const home = await core.spaces.create({ name: "Home", color: "green" });
  browser.tabs.activate(tab.id);
  const sidebar = adapter.connectSidebar();
  await settled();
  return { adapter, browser, core, work, home, tab, sidebar };
}

/** Lets the core's queued work run. */
const settled = () => new Promise((done) => setTimeout(done, 0));

const childrenOf = (adapter: FakeAdapter, folderId: string) =>
  adapter.browser.children(folderId).map((n) => n.id);

describe("a new bookmark of the active tab", () => {
  it("moves to the end of the tab's Space's folder, binds the tab, and moves it to the pinned list", async () => {
    const { adapter, browser, core, work, tab } = await withTab();
    const older = browser.add(work.folderId, "Older", "https://older.example/");
    expect(core.temporaryTabs.list().map((t) => t.id)).toEqual([tab.id]);

    const bookmark = browser.add(TOOLBAR, "Guide", "https://docs.example/guide");

    await expect.poll(() => childrenOf(adapter, work.folderId)).toEqual([older, bookmark]);
    expect(await core.pinned.tree()).toMatchObject({
      children: [{ id: older, open: false }, { id: bookmark, title: "Guide", open: true, drifted: false }],
    });
    expect(core.pinned.isBoundTab(tab.id)).toBe(true);
    expect(core.temporaryTabs.list()).toEqual([]);
    expect(browser.tabs.open.get(tab.id)?.url).toBe("https://docs.example/guide");
  });

  it("opening the new entry focuses its tab instead of opening another", async () => {
    const { adapter, browser, core, tab } = await withTab();
    const bookmark = browser.add(TOOLBAR, "Guide", "https://docs.example/guide");
    await expect.poll(() => core.pinned.isBoundTab(tab.id)).toBe(true);

    await adapter.send({ type: "openEntry", entryId: bookmark });

    expect([...browser.tabs.open.keys()]).toEqual([tab.id]);
  });

  it("reports the pin to the sidebar", async () => {
    const { browser, tab, sidebar } = await withTab();

    const bookmark = browser.add(TOOLBAR, "Guide", "https://docs.example/guide");

    await expect.poll(() => reportsTo(sidebar)).toEqual([{ type: "pinned", entryId: bookmark, tabId: tab.id }]);
  });

  it("is only bound, not moved, when it is created inside the Space's folder already", async () => {
    const { adapter, browser, core, work, tab } = await withTab();
    const folder = browser.add(work.folderId, "Reading");
    const other = browser.add(work.folderId, "Other", "https://other.example/");

    const bookmark = browser.add(folder, "Guide", "https://docs.example/guide");

    await expect.poll(() => core.pinned.isBoundTab(tab.id)).toBe(true);
    expect(childrenOf(adapter, work.folderId)).toEqual([folder, other]);
    expect(childrenOf(adapter, folder)).toEqual([bookmark]);
  });
});

describe("a new bookmark that is not a pin", () => {
  /** Waits for the core, then checks that the bookmark stayed where it was and nothing was bound. */
  async function expectUntouched(setup: Awaited<ReturnType<typeof withTab>>, bookmark: string, parentId: string) {
    await settled();
    await settled();
    expect(setup.browser.nodes.get(bookmark)?.parentId).toBe(parentId);
    expect(setup.core.pinned.isBoundTab(setup.tab.id)).toBe(false);
    expect(reportsTo(setup.sidebar)).toEqual([]);
  }

  it("stays where it is when it came from Sync or an import, added long before", async () => {
    const setup = await withTab();
    const added = Date.now() - 60 * 60 * 1000;

    const bookmark = setup.browser.add(TOOLBAR, "Guide", "https://docs.example/guide", { dateAdded: added });

    await expectUntouched(setup, bookmark, TOOLBAR);
  });

  it("stays where it is when its URL is not the active tab's", async () => {
    const setup = await withTab();

    const bookmark = setup.browser.add(OTHER_BOOKMARKS, "Elsewhere", "https://elsewhere.example/");

    await expectUntouched(setup, bookmark, OTHER_BOOKMARKS);
  });

  it("stays where it is when no browser window has focus, as in the bookmark manager", async () => {
    const setup = await withTab();
    setup.browser.tabs.windowFocused = false;

    const bookmark = setup.browser.add(OTHER_BOOKMARKS, "Guide", "https://docs.example/guide");

    await expectUntouched(setup, bookmark, OTHER_BOOKMARKS);
  });

  it("stays where it is when the active tab is outside every Space's container", async () => {
    const setup = await withTab();
    const outside = setup.browser.tabs.add("https://docs.example/guide", "firefox-default");
    setup.browser.tabs.activate(outside.id);

    const bookmark = setup.browser.add(TOOLBAR, "Guide", "https://docs.example/guide");

    await expectUntouched(setup, bookmark, TOOLBAR);
  });

  it("stays where it is when the active tab is in a private window", async () => {
    const setup = await withTab("https://docs.example/guide", { private: true });

    const bookmark = setup.browser.add(TOOLBAR, "Guide", "https://docs.example/guide");

    await expectUntouched(setup, bookmark, TOOLBAR);
  });

  it("stays where it is when the active tab is bound already", async () => {
    const setup = await withTab();
    const first = setup.browser.add(TOOLBAR, "Guide", "https://docs.example/guide");
    await expect.poll(() => setup.core.pinned.isBoundTab(setup.tab.id)).toBe(true);

    const second = setup.browser.add(TOOLBAR, "Guide again", "https://docs.example/guide");
    await settled();
    await settled();

    expect(setup.browser.nodes.get(second)?.parentId).toBe(TOOLBAR);
    expect(await setup.core.pinned.tree()).toMatchObject({ children: [{ id: first, open: true }] });
  });
});
