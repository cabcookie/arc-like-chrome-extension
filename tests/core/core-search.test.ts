import { describe, expect, it } from "vitest";
import { startCore } from "../../src/core/core";
import { FakeAdapter } from "./fake-browser";

const settled = () => new Promise((done) => setTimeout(done, 0));

/** A core with Work active and Home beside it, and the experimental features on unless `experimental` is false. */
async function withTwoSpaces({ experimental = true } = {}) {
  const adapter = new FakeAdapter();
  const core = await startCore(adapter);
  if (experimental) await adapter.send({ type: "setExperimental", on: true });
  const work = core.spaces.active()!;
  const home = await core.spaces.create({ name: "Home", color: "green" });
  return { adapter, core, work, home, browser: adapter.browser };
}

/** Three tabs in window 2, the middle one the tab the user is looking at; returns it. */
function withCurrentTab(browser: FakeAdapter["browser"], containerId: string) {
  browser.tabList.add("https://left.example/", containerId, "Left", 2);
  const current = browser.tabList.add("https://current.example/", containerId, "Current", 2, true);
  browser.tabList.add("https://right.example/", containerId, "Right", 2);
  browser.tabList.current = current.id;
  return current;
}

/** Where the tab with the URL was opened. */
function openedAt(browser: FakeAdapter["browser"], url: string) {
  const tab = [...browser.tabList.open.values()].find((t) => t.url === url);
  return tab && { windowId: tab.windowId, index: tab.index };
}

describe("the core's search of the active Space", () => {
  it("records the pages its Spaces' tabs finish loading", async () => {
    const { adapter, core, work } = await withTwoSpaces();

    adapter.browser.visits.load({ containerId: work.containerId, url: "https://news.example/", title: "News" });

    expect(core.visited.list(work.id)).toMatchObject([{ url: "https://news.example/", title: "News" }]);
  });

  it("records nothing while the experimental command bar is off, and keeps the lists when it turns off", async () => {
    const { adapter, core, browser, work } = await withTwoSpaces({ experimental: false });

    browser.visits.load({ containerId: work.containerId, url: "https://example.com/off" });
    expect(core.visited.list(work.id)).toEqual([]);
    await adapter.send({ type: "setExperimental", on: true });
    browser.visits.load({ containerId: work.containerId, url: "https://example.com/on" });
    await adapter.send({ type: "setExperimental", on: false });
    browser.visits.load({ containerId: work.containerId, url: "https://example.com/off-again" });

    expect(core.visited.list(work.id).map((p) => p.url)).toEqual(["https://example.com/on"]);
  });

  it("answers a query with the active Space's pinned entries, open tabs and visited pages only", async () => {
    const { adapter, browser, work, home } = await withTwoSpaces();
    const entry = browser.add(work.folderId, "Report entry", "https://report.example/entry");
    const tab = browser.tabList.add("https://report.example/tab", work.containerId, "Report tab");
    browser.visits.load({ containerId: work.containerId, url: "https://report.example/page", title: "Report page" });
    browser.tabList.add("https://report.example/home-tab", home.containerId, "Report at home");
    browser.visits.load({ containerId: home.containerId, url: "https://report.example/home", title: "Report at home" });
    await settled();

    const results = (await adapter.send({ type: "searchSpace", query: "report" })) as { url: string }[];

    expect(results).toEqual(
      expect.arrayContaining([
        { kind: "entry", entryId: entry, title: "Report entry", url: "https://report.example/entry", opens: "openEntry" },
        { kind: "tab", tabId: tab.id, title: "Report tab", url: "https://report.example/tab", opens: "focusTab" },
        { kind: "page", title: "Report page", url: "https://report.example/page", opens: "openPage" },
      ]),
    );
    expect(results).toHaveLength(3);
  });

  it("finds pinned entries inside folders, and gives an open entry's bound tab as what opening it focuses", async () => {
    const { adapter, browser, work } = await withTwoSpaces();
    const folder = browser.add(work.folderId, "Folder");
    const entry = browser.add(folder, "Deep docs", "https://docs.example/");
    await adapter.send({ type: "openEntry", entryId: entry });

    await expect(adapter.send({ type: "searchSpace", query: "deep" })).resolves.toEqual([
      { kind: "entry", entryId: entry, title: "Deep docs", url: "https://docs.example/", opens: "focusTab" },
    ]);
  });

  it("takes a limit", async () => {
    const { adapter, browser, work } = await withTwoSpaces();
    for (const n of [1, 2, 3]) browser.visits.load({ containerId: work.containerId, url: `https://example.com/${n}` });

    await expect(adapter.send({ type: "searchSpace", query: "example", limit: 2 })).resolves.toHaveLength(2);
  });

  it("leaves a search with a query that is no string unanswered", async () => {
    const { adapter } = await withTwoSpaces();

    expect(adapter.send({ type: "searchSpace", query: 7 })).toBeUndefined();
    expect(adapter.send({ type: "searchSpace", query: "a", limit: "2" })).toBeUndefined();
  });

  it("records a pinned tab's page with the page's own title, never the name it shows (ARC-76)", async () => {
    const { adapter, core, browser, work } = await withTwoSpaces();
    const entry = browser.add(work.folderId, "My name", "https://docs.example/");
    await adapter.send({ type: "openEntry", entryId: entry });
    const tabId = [...browser.tabs.open.keys()][0]!;
    browser.tabs.navigate(tabId, "https://docs.example/", "Docs page");
    await expect.poll(() => core.pinned.shownName(tabId)).toBe("My name");

    browser.visits.load({ tabId, containerId: work.containerId, url: "https://docs.example/", title: "My name" });

    expect(core.visited.list(work.id)).toMatchObject([{ url: "https://docs.example/", title: "Docs page" }]);
  });

  it("forgets every Space's visited pages when asked", async () => {
    const { adapter, core, browser, work, home } = await withTwoSpaces();
    browser.visits.load({ containerId: work.containerId, url: "https://example.com/w" });
    browser.visits.load({ containerId: home.containerId, url: "https://example.com/h" });

    await adapter.send({ type: "forgetVisitedPages" });

    expect(core.visited.list(work.id)).toEqual([]);
    expect(core.visited.list(home.id)).toEqual([]);
    expect([...browser.storage.keys()].filter((key) => key.startsWith("visited"))).toEqual([]);
  });

  it("deletes a Space's visited pages with the Space", async () => {
    const { adapter, core, browser, home } = await withTwoSpaces();
    browser.visits.load({ containerId: home.containerId, url: "https://example.com/" });
    await core.visited.written();
    expect(browser.storage.has(`visited:${home.id}`)).toBe(true);

    await adapter.send({ type: "deleteSpace", spaceId: home.id, confirmed: true });

    expect(browser.storage.has(`visited:${home.id}`)).toBe(false);
  });
});

describe("the core's opening of a search result", () => {
  it("focuses an open tab instead of opening it twice", async () => {
    const { adapter, browser, work } = await withTwoSpaces();
    const tab = browser.tabList.add("https://example.com/", work.containerId);
    browser.tabList.add("https://other.example/", work.containerId, "Other", 1, true);
    await settled();

    await adapter.send({ type: "openSearchResult", result: { kind: "tab", tabId: tab.id } });

    expect(browser.tabList.open.get(tab.id)?.active).toBe(true);
    expect(browser.tabList.open.size).toBe(2);
  });

  it("focuses an open tab in its own window when that is another", async () => {
    const { adapter, browser, work } = await withTwoSpaces();
    browser.tabList.add("https://here.example/", work.containerId, "Here", 1, true);
    const tab = browser.tabList.add("https://there.example/", work.containerId, "There", 2);
    await settled();

    await adapter.send({ type: "openSearchResult", result: { kind: "tab", tabId: tab.id } });

    expect(browser.tabList.open.get(tab.id)?.active).toBe(true);
    expect(browser.tabList.focusedWindow).toBe(2);
  });

  it("opens a pinned entry as its bound tab", async () => {
    const { adapter, core, browser, work } = await withTwoSpaces();
    const entry = browser.add(work.folderId, "Docs", "https://docs.example/");

    await adapter.send({ type: "openSearchResult", result: { kind: "entry", entryId: entry } });

    await expect(core.pinned.tree()).resolves.toMatchObject({ children: [{ id: entry, open: true }] });
  });

  it("opens a visited page in a new temporary tab in the active Space", async () => {
    const { adapter, core, browser, work } = await withTwoSpaces();

    await adapter.send({ type: "openSearchResult", result: { kind: "page", url: "https://example.com/a" } });

    expect([...browser.tabList.open.values()]).toEqual([
      expect.objectContaining({ url: "https://example.com/a", containerId: work.containerId, active: true }),
    ]);
    await settled();
    expect(core.temporaryTabs.list()).toHaveLength(1);
  });

  it("opens a visited page next to the current tab, in its window", async () => {
    const { adapter, browser, work } = await withTwoSpaces();
    const current = withCurrentTab(browser, work.containerId);
    await settled();

    await adapter.send({ type: "openSearchResult", result: { kind: "page", url: "https://example.com/a" } });

    expect(openedAt(browser, "https://example.com/a")).toEqual({ windowId: 2, index: current.index + 1 });
  });

  it("opens the last line next to the current tab, for an address and for a search", async () => {
    const { adapter, browser, work } = await withTwoSpaces();
    const current = withCurrentTab(browser, work.containerId);
    await settled();

    await adapter.send({ type: "openSearchResult", result: { kind: "text", text: "example.com/docs" } });
    await adapter.send({ type: "openSearchResult", result: { kind: "text", text: "firefox" } });

    expect(openedAt(browser, "https://example.com/docs")).toEqual({ windowId: 2, index: current.index + 1 });
    expect(openedAt(browser, "about:newtab")).toEqual({ windowId: 2, index: current.index + 1 });
  });

  it("refuses a page that is not http or https", async () => {
    const { adapter, browser } = await withTwoSpaces();

    await expect(
      adapter.send({ type: "openSearchResult", result: { kind: "page", url: "javascript:alert(1)" } }),
    ).rejects.toThrow();
    expect(browser.tabList.open.size).toBe(0);
  });

  it("opens text that names an address in a new temporary tab", async () => {
    const { adapter, browser, work } = await withTwoSpaces();

    await adapter.send({ type: "openSearchResult", result: { kind: "text", text: "example.com/docs" } });

    expect([...browser.tabList.open.values()]).toEqual([
      expect.objectContaining({ url: "https://example.com/docs", containerId: work.containerId }),
    ]);
    expect(browser.searches).toEqual([]);
  });

  it("searches other text with the default engine in a new temporary tab", async () => {
    const { adapter, browser, work } = await withTwoSpaces();

    await adapter.send({ type: "openSearchResult", result: { kind: "text", text: "  firefox extensions " } });

    const [tab] = [...browser.tabList.open.values()];
    expect(tab).toMatchObject({ containerId: work.containerId, active: true });
    expect(browser.searches).toEqual([{ tabId: tab!.id, text: "firefox extensions" }]);
  });

  it("does nothing for blank text, and leaves a result it does not know unanswered", async () => {
    const { adapter, browser } = await withTwoSpaces();

    await adapter.send({ type: "openSearchResult", result: { kind: "text", text: "   " } });

    expect(browser.tabList.open.size).toBe(0);
    expect(adapter.send({ type: "openSearchResult", result: { kind: "other" } })).toBeUndefined();
    expect(adapter.send({ type: "openSearchResult", result: { kind: "tab", tabId: "1" } })).toBeUndefined();
  });
});
