import { beforeEach, describe, expect, it, vi } from "vitest";

// The Firefox adapter's hiding of tabs (ARC-39), with the `browser` object it
// calls replaced by mocks: each adapter call must become the right tabs call.
const browser = vi.hoisted(() => ({
  tabs: { query: vi.fn(), hide: vi.fn(), show: vi.fn() },
}));

vi.mock("wxt/browser", () => ({ browser }));

const { FirefoxAdapter } = await import("../../src/adapters/firefox/adapter");

beforeEach(() => vi.resetAllMocks());

describe("the Firefox adapter's tab visibility", () => {
  const { tabVisibility } = new FirefoxAdapter();

  it("lists every tab with its container, whether it is hidden and when it was last used", async () => {
    browser.tabs.query.mockResolvedValue([
      { id: 7, windowId: 2, cookieStoreId: "firefox-container-4", url: "https://a.example/", hidden: true, lastAccessed: 1700 },
      { id: 8, windowId: 2, cookieStoreId: "firefox-private", url: "https://b.example/", hidden: false, lastAccessed: 1800 },
    ]);

    await expect(tabVisibility.all()).resolves.toEqual([
      { id: 7, windowId: 2, containerId: "firefox-container-4", url: "https://a.example/", hidden: true, lastAccessed: 1700 },
      { id: 8, windowId: 2, containerId: "firefox-private", url: "https://b.example/", hidden: false, lastAccessed: 1800 },
    ]);
    expect(browser.tabs.query).toHaveBeenCalledWith({});
  });

  it("hides and shows tabs by id", async () => {
    await tabVisibility.hide([7, 8]);
    await tabVisibility.show([9]);

    expect(browser.tabs.hide).toHaveBeenCalledWith([7, 8]);
    expect(browser.tabs.show).toHaveBeenCalledWith([9]);
  });
});
