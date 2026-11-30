import { beforeEach, describe, expect, it, vi } from "vitest";

// The parts of the Firefox adapter that pinning uses (ARC-37), with the
// `browser` object it calls replaced by mocks.
const browser = vi.hoisted(() => ({
  runtime: {
    onMessage: { addListener: vi.fn() },
    sendMessage: vi.fn(),
  },
  bookmarks: {
    create: vi.fn(),
    onCreated: { addListener: vi.fn() },
    onChanged: { addListener: vi.fn() },
    onMoved: { addListener: vi.fn() },
    onRemoved: { addListener: vi.fn() },
  },
  windows: { getLastFocused: vi.fn() },
}));

vi.mock("wxt/browser", () => ({ browser }));

const { FirefoxAdapter } = await import("../../src/adapters/firefox/adapter");

beforeEach(() => vi.resetAllMocks());

const listenerOf = <T>(event: { addListener: { mock: { calls: unknown[][] } } }) =>
  event.addListener.mock.calls[0]![0] as T;

describe("the Firefox adapter's bookmarks, for pinning", () => {
  it("creates a bookmark in a folder at an index and returns its id", async () => {
    browser.bookmarks.create.mockResolvedValue({ id: "b7" });

    await expect(
      new FirefoxAdapter().bookmarks.create({ parentId: "f1", index: 2, title: "Guide", url: "https://docs.example/" }),
    ).resolves.toBe("b7");
    expect(browser.bookmarks.create).toHaveBeenCalledWith({
      parentId: "f1",
      index: 2,
      title: "Guide",
      url: "https://docs.example/",
    });
  });

  it("reports every new bookmark with its folder and the time it was added, and no folder or separator", () => {
    const heard: unknown[] = [];
    new FirefoxAdapter().bookmarks.onCreated((bookmark) => heard.push(bookmark));
    const created = listenerOf<(id: string, node: object) => void>(browser.bookmarks.onCreated);

    created("b1", { id: "b1", parentId: "toolbar_____", title: "Guide", url: "https://docs.example/", type: "bookmark", dateAdded: 1234, index: 0 });
    created("f1", { id: "f1", parentId: "toolbar_____", title: "Folder", type: "folder", dateAdded: 1235, index: 1 });
    created("s1", { id: "s1", parentId: "toolbar_____", title: "", url: "data:", type: "separator", dateAdded: 1236, index: 2 });

    expect(heard).toEqual([
      { id: "b1", parentId: "toolbar_____", title: "Guide", url: "https://docs.example/", dateAdded: 1234 },
    ]);
  });

  it("reports a removal with the node's place and every id it took away", () => {
    const heard: unknown[] = [];
    new FirefoxAdapter().bookmarks.onRemoved((removed) => heard.push(removed));
    const removed = listenerOf<(id: string, info: object) => void>(browser.bookmarks.onRemoved);

    removed("b1", {
      parentId: "f1",
      index: 3,
      node: { id: "b1", parentId: "f1", title: "Guide", url: "https://docs.example/", type: "bookmark" },
    });
    removed("f2", {
      parentId: "f1",
      index: 0,
      node: { id: "f2", parentId: "f1", title: "Folder", type: "folder", children: [{ id: "b2", title: "", url: "https://x.example/" }] },
    });

    expect(heard).toEqual([
      { id: "b1", parentId: "f1", index: 3, title: "Guide", url: "https://docs.example/", removedIds: ["b1"] },
      { id: "f2", parentId: "f1", index: 0, title: "Folder", removedIds: ["f2", "b2"] },
    ]);
  });
});

describe("the Firefox adapter's active tab", () => {
  const { tabs } = new FirefoxAdapter();
  const tab = { id: 4, windowId: 2, cookieStoreId: "firefox-container-1", url: "https://docs.example/", title: "Docs" };

  it("is the active tab of the focused window, with whether that window is private", async () => {
    browser.windows.getLastFocused.mockResolvedValue({
      focused: true,
      incognito: false,
      tabs: [{ ...tab, id: 3, active: false }, { ...tab, active: true }],
    });

    await expect(tabs.active()).resolves.toEqual({
      id: 4,
      windowId: 2,
      containerId: "firefox-container-1",
      url: "https://docs.example/",
      title: "Docs",
      private: false,
    });
    expect(browser.windows.getLastFocused).toHaveBeenCalledWith({ populate: true });
  });

  it("is in a private window when the window is", async () => {
    browser.windows.getLastFocused.mockResolvedValue({ focused: true, incognito: true, tabs: [{ ...tab, active: true }] });

    await expect(tabs.active()).resolves.toMatchObject({ id: 4, private: true });
  });

  it("is none while no browser window has focus", async () => {
    browser.windows.getLastFocused.mockResolvedValue({ focused: false, incognito: false, tabs: [{ ...tab, active: true }] });

    await expect(tabs.active()).resolves.toBeUndefined();
  });
});

describe("the Firefox adapter's reports to the sidebar", () => {
  it("sends a report as a runtime message, and ignores that no sidebar is open", async () => {
    browser.runtime.sendMessage.mockRejectedValue(new Error("Could not establish connection. Receiving end does not exist."));

    new FirefoxAdapter().report({ type: "pinned", entryId: "b1", tabId: 4 });
    await new Promise((done) => setTimeout(done, 0));

    expect(browser.runtime.sendMessage).toHaveBeenCalledWith({ type: "pinned", entryId: "b1", tabId: 4 });
  });
});
