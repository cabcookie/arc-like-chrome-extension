import { beforeEach, describe, expect, it, vi } from "vitest";

// The Firefox adapter's open tabs, with the `browser` object it calls replaced
// by mocks: each adapter call must become the right WebExtension call.
const browser = vi.hoisted(() => ({
  tabs: {
    query: vi.fn(),
    get: vi.fn(),
    create: vi.fn(),
    remove: vi.fn(),
    reload: vi.fn(),
    update: vi.fn(),
    onActivated: { addListener: vi.fn() },
    onCreated: { addListener: vi.fn() },
    onUpdated: { addListener: vi.fn() },
    onMoved: { addListener: vi.fn() },
    onAttached: { addListener: vi.fn() },
    onRemoved: { addListener: vi.fn() },
  },
  windows: { update: vi.fn(), getLastFocused: vi.fn() },
}));

vi.mock("wxt/browser", () => ({ browser }));

const { FirefoxAdapter } = await import("../../src/adapters/firefox/adapter");

beforeEach(() => vi.resetAllMocks());

const firefoxTab = {
  id: 7,
  windowId: 2,
  index: 3,
  active: true,
  cookieStoreId: "firefox-container-4",
  url: "https://example.com/",
  title: "Example",
  favIconUrl: "https://example.com/favicon.ico",
};

const openTab = {
  id: 7,
  windowId: 2,
  index: 3,
  active: true,
  containerId: "firefox-container-4",
  url: "https://example.com/",
  title: "Example",
  favIconUrl: "https://example.com/favicon.ico",
};

/** The listener the adapter registered on a Firefox event. */
const registered = (event: { addListener: ReturnType<typeof vi.fn> }) =>
  event.addListener.mock.calls[0]![0] as (...args: unknown[]) => unknown;

describe("the Firefox adapter's open tabs", () => {
  const { tabList } = new FirefoxAdapter();

  it("lists every open tab, a tab in the default container with no container", async () => {
    browser.tabs.query.mockResolvedValue([
      firefoxTab,
      { ...firefoxTab, id: 8, cookieStoreId: "firefox-default", favIconUrl: undefined },
    ]);

    await expect(tabList.all()).resolves.toEqual([
      openTab,
      { ...openTab, id: 8, containerId: undefined, favIconUrl: undefined },
    ]);
    expect(browser.tabs.query).toHaveBeenCalledWith({});
  });

  it("focuses a window, and brings it to the front", async () => {
    browser.windows.update.mockResolvedValue({});

    await tabList.focusWindow(2);

    expect(browser.windows.update).toHaveBeenCalledWith(2, { focused: true });
  });

  it("opens a tab in a container, at a place, and returns it", async () => {
    browser.tabs.create.mockResolvedValue(firefoxTab);

    await expect(
      tabList.create({
        containerId: "firefox-container-4",
        url: "https://example.com/",
        windowId: 2,
        index: 3,
        active: true,
      }),
    ).resolves.toEqual(openTab);
    expect(browser.tabs.create).toHaveBeenCalledWith({
      cookieStoreId: "firefox-container-4",
      url: "https://example.com/",
      windowId: 2,
      index: 3,
      active: true,
    });
  });

  it("opens the new tab page when given no URL", async () => {
    browser.tabs.create.mockResolvedValue(firefoxTab);

    await tabList.create({ containerId: "firefox-container-4", active: true });

    expect(browser.tabs.create).toHaveBeenCalledWith({ cookieStoreId: "firefox-container-4", active: true });
  });

  it("closes a tab", async () => {
    await tabList.remove(7);

    expect(browser.tabs.remove).toHaveBeenCalledWith(7);
  });

  it("reports new tabs", () => {
    const listener = vi.fn();
    tabList.onCreated(listener);

    registered(browser.tabs.onCreated)(firefoxTab);

    expect(listener).toHaveBeenCalledWith(openTab);
  });

  it("reports changes of a tab's URL, title or favicon", () => {
    const listener = vi.fn();
    tabList.onUpdated(listener);

    expect(browser.tabs.onUpdated.addListener).toHaveBeenCalledWith(expect.any(Function), {
      properties: ["url", "title", "favIconUrl"],
    });
    registered(browser.tabs.onUpdated)(7, { title: "Example" }, firefoxTab);

    expect(listener).toHaveBeenCalledWith(openTab);
  });

  it("reports a tab whose page finished loading, and only then", () => {
    const listener = vi.fn();
    tabList.onLoaded(listener);

    expect(browser.tabs.onUpdated.addListener).toHaveBeenCalledWith(expect.any(Function), { properties: ["status"] });
    registered(browser.tabs.onUpdated)(7, { status: "loading" }, firefoxTab);
    registered(browser.tabs.onUpdated)(7, { status: "complete" }, firefoxTab);

    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener).toHaveBeenCalledWith(7);
  });

  it("reports a tab moved within a window or to another one, as it is after the move", async () => {
    browser.tabs.get.mockResolvedValue(firefoxTab);
    const listener = vi.fn();
    tabList.onMoved(listener);

    await registered(browser.tabs.onMoved)(7, { windowId: 2, fromIndex: 0, toIndex: 3 });
    await registered(browser.tabs.onAttached)(7, { newWindowId: 2, newPosition: 3 });

    expect(browser.tabs.get).toHaveBeenCalledWith(7);
    expect(listener.mock.calls).toEqual([[openTab], [openTab]]);
  });

  it("reports nothing for a tab that closed before it could be read after a move", async () => {
    browser.tabs.get.mockRejectedValue(new Error("Invalid tab ID: 7"));
    const listener = vi.fn();
    tabList.onMoved(listener);

    await registered(browser.tabs.onMoved)(7, { windowId: 2, fromIndex: 0, toIndex: 3 });

    expect(listener).not.toHaveBeenCalled();
  });

  it("reports closed tabs", () => {
    const listener = vi.fn();
    tabList.onRemoved(listener);

    registered(browser.tabs.onRemoved)(7, { windowId: 2, isWindowClosing: false });

    expect(listener).toHaveBeenCalledWith(7);
  });

  it("reports the tab that becomes the one its window shows", () => {
    const listener = vi.fn();
    tabList.onActivated(listener);

    registered(browser.tabs.onActivated)({ tabId: 7, previousTabId: 6, windowId: 2 });

    expect(listener).toHaveBeenCalledWith(7, 2);
  });

  it("reloads a tab", async () => {
    await tabList.reload(7);

    expect(browser.tabs.reload).toHaveBeenCalledWith(7);
  });

  it("makes a tab the one its window shows", async () => {
    await tabList.activate(7);

    expect(browser.tabs.update).toHaveBeenCalledWith(7, { active: true });
  });

  it("gives the active tab of the last focused window as the current tab", async () => {
    browser.windows.getLastFocused.mockResolvedValue({
      focused: true,
      incognito: false,
      tabs: [{ ...firefoxTab, id: 6, active: false }, firefoxTab],
    });

    await expect(tabList.current()).resolves.toEqual(openTab);
    expect(browser.windows.getLastFocused).toHaveBeenCalledWith({ populate: true });
  });

  it("gives no current tab in a private window, where no Space's tab opens", async () => {
    browser.windows.getLastFocused.mockResolvedValue({ focused: true, incognito: true, tabs: [firefoxTab] });

    await expect(tabList.current()).resolves.toBeUndefined();
  });

  it("gives no current tab when Firefox has no window", async () => {
    browser.windows.getLastFocused.mockRejectedValue(new Error("No window"));

    await expect(tabList.current()).resolves.toBeUndefined();
  });
});
