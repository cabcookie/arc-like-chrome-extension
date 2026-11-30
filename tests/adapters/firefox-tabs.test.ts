import { beforeEach, describe, expect, it, vi } from "vitest";

// The Firefox adapter's bookmark trees, bookmark events and tabs (ARC-20),
// with the `browser` object it calls replaced by mocks.
const browser = vi.hoisted(() => {
  const event = () => ({ addListener: vi.fn() });
  return {
    runtime: { onMessage: event() },
    bookmarks: {
      getSubTree: vi.fn(),
      move: vi.fn(),
      onCreated: event(),
      onChanged: event(),
      onMoved: event(),
      onRemoved: event(),
    },
    tabs: {
      create: vi.fn(),
      update: vi.fn(),
      get: vi.fn(),
      query: vi.fn(),
      onRemoved: event(),
      onUpdated: event(),
    },
    windows: { update: vi.fn() },
  };
});

vi.mock("wxt/browser", () => ({ browser }));

const { FirefoxAdapter } = await import("../../src/adapters/firefox/adapter");

beforeEach(() => vi.clearAllMocks());

/** The listener the adapter registered on a mocked event. */
const listenerOf = (mock: { addListener: ReturnType<typeof vi.fn> }) =>
  mock.addListener.mock.calls[0]![0] as (...args: unknown[]) => void;

describe("the Firefox adapter's bookmark trees", () => {
  const { bookmarks } = new FirefoxAdapter();

  it("reads a folder with everything below it, telling folders, bookmarks and separators apart", async () => {
    browser.bookmarks.getSubTree.mockResolvedValue([
      {
        id: "f",
        parentId: "unfiled_____",
        title: "Work",
        type: "folder",
        children: [
          { id: "b", parentId: "f", title: "Docs", type: "bookmark", url: "https://docs.example/" },
          { id: "s", parentId: "f", title: "", type: "separator", url: "data:" },
          { id: "g", parentId: "f", title: "Empty", type: "folder", children: [] },
        ],
      },
    ]);

    await expect(bookmarks.subTree("f")).resolves.toEqual({
      id: "f",
      parentId: "unfiled_____",
      title: "Work",
      kind: "folder",
      children: [
        { id: "b", parentId: "f", title: "Docs", kind: "bookmark", url: "https://docs.example/" },
        { id: "s", parentId: "f", title: "", kind: "separator" },
        { id: "g", parentId: "f", title: "Empty", kind: "folder", children: [] },
      ],
    });
    expect(browser.bookmarks.getSubTree).toHaveBeenCalledWith("f");
  });

  it("reads no tree for an id that names no bookmark", async () => {
    browser.bookmarks.getSubTree.mockRejectedValue(new Error("Bookmark not found"));

    await expect(bookmarks.subTree("gone")).resolves.toBeUndefined();
  });

  it("moves a node into a folder at an index", async () => {
    await bookmarks.move("b", { parentId: "f", index: 2 });
    await bookmarks.move("b", { parentId: "g" });

    expect(browser.bookmarks.move).toHaveBeenNthCalledWith(1, "b", { parentId: "f", index: 2 });
    expect(browser.bookmarks.move).toHaveBeenNthCalledWith(2, "b", { parentId: "g" });
  });

  it("calls the listener on every bookmark event, with every node a removal took away", () => {
    const listener = vi.fn();
    bookmarks.onChanged(listener);

    listenerOf(browser.bookmarks.onCreated)("n", { id: "n" });
    listenerOf(browser.bookmarks.onChanged)("n", { title: "New" });
    listenerOf(browser.bookmarks.onMoved)("n", { parentId: "f", index: 0 });
    listenerOf(browser.bookmarks.onRemoved)("f", {
      parentId: "unfiled_____",
      index: 0,
      node: { id: "f", title: "Work", children: [{ id: "b", title: "Docs" }, { id: "g", title: "G", children: [{ id: "c", title: "C" }] }] },
    });

    expect(listener.mock.calls).toEqual([[[]], [[]], [[]], [["f", "b", "g", "c"]]]);
  });
});

describe("the Firefox adapter's tabs", () => {
  const { tabs } = new FirefoxAdapter();
  const firefoxTab = { id: 7, windowId: 3, cookieStoreId: "firefox-container-2", url: "https://docs.example/" };
  const tab = { id: 7, windowId: 3, containerId: "firefox-container-2", url: "https://docs.example/" };

  it("opens a URL in a new active tab in the container", async () => {
    browser.tabs.create.mockResolvedValue(firefoxTab);

    await expect(tabs.open("https://docs.example/", "firefox-container-2")).resolves.toEqual(tab);
    expect(browser.tabs.create).toHaveBeenCalledWith({
      url: "https://docs.example/",
      cookieStoreId: "firefox-container-2",
      active: true,
    });
  });

  it("focuses a tab and its window", async () => {
    await tabs.focus(tab);

    expect(browser.tabs.update).toHaveBeenCalledWith(7, { active: true });
    expect(browser.windows.update).toHaveBeenCalledWith(3, { focused: true });
  });

  it("navigates a tab to a URL", async () => {
    await tabs.navigate(7, "https://docs.example/");

    expect(browser.tabs.update).toHaveBeenCalledWith(7, { url: "https://docs.example/" });
  });

  it("gets a tab by id, and none for a closed one", async () => {
    browser.tabs.get.mockResolvedValueOnce(firefoxTab);
    browser.tabs.get.mockRejectedValueOnce(new Error("Invalid tab ID: 8"));

    await expect(tabs.get(7)).resolves.toEqual(tab);
    await expect(tabs.get(8)).resolves.toBeUndefined();
  });

  it("lists every open tab", async () => {
    browser.tabs.query.mockResolvedValue([firefoxTab, { ...firefoxTab, id: 8, cookieStoreId: "firefox-default" }]);

    await expect(tabs.all()).resolves.toEqual([tab, { ...tab, id: 8, containerId: "firefox-default" }]);
    expect(browser.tabs.query).toHaveBeenCalledWith({});
  });

  it("calls the listener with the id of every tab that closes", () => {
    const listener = vi.fn();
    tabs.onRemoved(listener);

    listenerOf(browser.tabs.onRemoved)(7, { windowId: 3, isWindowClosing: false });

    expect(listener).toHaveBeenCalledWith(7);
  });

  it("calls the listener with the tab as it is now when its URL or title changes, and asks Firefox for nothing else", () => {
    const listener = vi.fn();
    tabs.onUpdated(listener);

    const [registered, filter] = browser.tabs.onUpdated.addListener.mock.calls[0]!;
    expect(filter).toEqual({ properties: ["url", "title"] });
    (registered as (...args: unknown[]) => void)(7, { title: "A post" }, { ...firefoxTab, title: "A post" });

    expect(listener).toHaveBeenCalledWith({ ...tab, title: "A post" });
  });
});
