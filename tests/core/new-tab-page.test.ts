import { describe, expect, it } from "vitest";
import { startCore } from "../../src/core/core";
import type { NewTab } from "../../src/core/tabs/adapter";
import { FakeAdapter } from "./fake-browser";

// ARC-95, choice 29: ⌘T opens the command bar as the extension's new tab page.
// Firefox opens it in the default container; adoption reopens it in the
// active Space with its address, so the bar's field gets the keyboard. Enter
// opens a page in this tab, or focuses a tab and closes this one; Esc closes
// this tab unless it is the window's only one.

const settled = () => new Promise((done) => setTimeout(done, 0));

/** A core with the command bar on unless `commandBar` is false, and the new tabs the core opens. */
async function started({ commandBar = true } = {}) {
  const adapter = new FakeAdapter();
  const core = await startCore(adapter);
  if (commandBar) await adapter.send({ type: "setExperimental", on: true });
  const asked: NewTab[] = [];
  const create = adapter.tabList.create.bind(adapter.tabList);
  adapter.tabList.create = (details) => {
    asked.push(details);
    return create(details);
  };
  const page = adapter.browser.commandBar.newTabPage;
  return { adapter, core, browser: adapter.browser, tabs: adapter.browser.tabList, asked, page, work: core.spaces.active()! };
}

describe("adopting the extension's new tab page", () => {
  it("reopens it in the active Space with its address while the command bar is on, so its field gets the keyboard", async () => {
    const { tabs, asked, page, work } = await started();
    const original = tabs.add(page, undefined, "New tab", 1, true);
    await settled();

    expect(asked).toEqual([
      { containerId: work.containerId, url: page, windowId: original.windowId, index: original.index, active: true },
    ]);
    expect(tabs.open.has(original.id)).toBe(false);
  });

  it("reopens it without an address while the command bar is off, so Firefox shows its new tab page and focuses its address bar", async () => {
    const { tabs, asked, page, work } = await started({ commandBar: false });
    const original = tabs.add(page, undefined, "New tab", 1, true);
    await settled();

    expect(asked).toEqual([{ containerId: work.containerId, windowId: original.windowId, index: original.index, active: true }]);
    expect(tabs.open.has(original.id)).toBe(false);
  });
});

describe("adopting the extension's new tab page whose ⌘T woke the background script", () => {
  it("reopens it with its address when the command bar was on, once the core has read the switch (ARC-108)", async () => {
    const adapter = new FakeAdapter();
    adapter.browser.storage.set("experimental", { version: 1, on: true });
    // The switch's read answers after the settings' read, as storage may.
    const get = adapter.storage.get.bind(adapter.storage);
    adapter.storage.get = async (key) => {
      if (key === "experimental") await new Promise((done) => setTimeout(done, 5));
      return get(key);
    };
    const asked: NewTab[] = [];
    const create = adapter.tabList.create.bind(adapter.tabList);
    adapter.tabList.create = (details) => {
      asked.push(details);
      return create(details);
    };
    const page = adapter.browser.commandBar.newTabPage;
    // The tab's event comes before the core has started, as the one that wakes it does.
    const starting = startCore(adapter);
    const original = adapter.browser.tabList.add(page, undefined, "New tab", 1, true);
    const core = await starting;
    await settled();

    expect(asked).toEqual([
      { containerId: core.spaces.active()!.containerId, url: page, windowId: original.windowId, index: original.index, active: true },
    ]);
  });
});

describe("the sidebar's New tab row", () => {
  it("opens the extension's new tab page with its address while the command bar is on", async () => {
    const { adapter, asked, page, work } = await started();

    await adapter.send({ type: "openTemporaryTab" });

    expect(asked).toEqual([{ containerId: work.containerId, url: page, active: true }]);
  });

  it("opens the browser's new tab page without an address while the command bar is off", async () => {
    const { adapter, asked, work } = await started({ commandBar: false });

    await adapter.send({ type: "openTemporaryTab" });

    expect(asked).toEqual([{ containerId: work.containerId, active: true }]);
  });
});

describe("Enter on the new tab page", () => {
  /** The new tab page in the active Space, with another tab of the Space before it. */
  async function onNewTabPage() {
    const setup = await started();
    const other = setup.tabs.add("https://other.example/", setup.work.containerId, "Other", 1);
    const newTab = setup.tabs.add(setup.page, setup.work.containerId, "New tab", 1, true);
    setup.tabs.current = newTab.id;
    await settled();
    return { ...setup, other, newTab };
  }

  it("opens a visited page in this tab", async () => {
    const { adapter, tabs, asked, newTab } = await onNewTabPage();

    await adapter.send({ type: "openSearchResult", result: { kind: "page", url: "https://news.example/" }, newTab: newTab.id });

    expect(asked).toEqual([]);
    expect(tabs.open.get(newTab.id)?.url).toBe("https://news.example/");
  });

  it("opens an address typed as the last line in this tab", async () => {
    const { adapter, tabs, asked, newTab } = await onNewTabPage();

    await adapter.send({ type: "openSearchResult", result: { kind: "text", text: "docs.example" }, newTab: newTab.id });

    expect(asked).toEqual([]);
    expect(tabs.open.get(newTab.id)?.url).toBe("https://docs.example/");
  });

  it("searches the web for the last line in this tab", async () => {
    const { adapter, browser, asked, newTab } = await onNewTabPage();

    await adapter.send({ type: "openSearchResult", result: { kind: "text", text: "zebra crossing" }, newTab: newTab.id });

    expect(asked).toEqual([]);
    expect(browser.searches).toEqual([{ tabId: newTab.id, text: "zebra crossing" }]);
  });

  it("focuses an open tab and closes this one", async () => {
    const { adapter, tabs, other, newTab } = await onNewTabPage();

    await adapter.send({ type: "openSearchResult", result: { kind: "tab", tabId: other.id }, newTab: newTab.id });

    expect(tabs.open.get(other.id)?.active).toBe(true);
    expect(tabs.open.has(newTab.id)).toBe(false);
  });

  it("opens a pinned tab as its bound tab and closes this one", async () => {
    const { adapter, browser, tabs, work, newTab } = await onNewTabPage();
    const entryId = browser.add(work.folderId, "Zebra notes", "https://zebra.example/");
    await settled();

    await adapter.send({ type: "openSearchResult", result: { kind: "entry", entryId }, newTab: newTab.id });

    expect(tabs.open.has(newTab.id)).toBe(false);
    expect([...tabs.open.values()]).toContainEqual(
      expect.objectContaining({ url: "https://zebra.example/", containerId: work.containerId }),
    );
  });
});

describe("Esc on the new tab page", () => {
  it("closes this tab when its window shows another", async () => {
    const { adapter, tabs, page, work } = await started();
    tabs.add("https://other.example/", work.containerId, "Other", 1);
    const newTab = tabs.add(page, work.containerId, "New tab", 1, true);

    expect(await adapter.send({ type: "closeNewTab", tabId: newTab.id })).toEqual({ closed: true });
    expect(tabs.open.has(newTab.id)).toBe(false);
  });

  it("keeps this tab when it is the only one its window shows, even beside other Spaces' hidden tabs", async () => {
    const { adapter, browser, tabs, page, work } = await started();
    const home = await adapter.send({ type: "createSpace", name: "Home", color: "green" });
    const hidden = tabs.add("https://home.example/", (home as { containerId: string }).containerId, "Home", 1);
    browser.tabVisibility.hidden.add(hidden.id);
    tabs.add("https://elsewhere.example/", work.containerId, "Elsewhere", 2);
    const newTab = tabs.add(page, work.containerId, "New tab", 1, true);

    expect(await adapter.send({ type: "closeNewTab", tabId: newTab.id })).toEqual({ closed: false });
    expect(tabs.open.has(newTab.id)).toBe(true);
  });
});
