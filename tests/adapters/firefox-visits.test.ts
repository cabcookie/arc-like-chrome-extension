import { beforeEach, describe, expect, it, vi } from "vitest";

// The Firefox adapter's finished page loads (ARC-79), with the `browser`
// object it calls replaced by mocks.
const browser = vi.hoisted(() => ({
  tabs: { onUpdated: { addListener: vi.fn() } },
  storage: { local: { get: vi.fn(), set: vi.fn(), remove: vi.fn() }, session: {} },
}));

vi.mock("wxt/browser", () => ({ browser }));

const { FirefoxAdapter } = await import("../../src/adapters/firefox/adapter");

beforeEach(() => vi.resetAllMocks());

const tab = {
  id: 7,
  cookieStoreId: "firefox-container-4",
  url: "https://example.com/",
  title: "Example",
  incognito: false,
  status: "complete",
};

describe("the Firefox adapter's visits", () => {
  it("reports a page once its tab's status becomes complete, and listens for status changes only", () => {
    const { visits } = new FirefoxAdapter();
    const heard = vi.fn();
    visits.onVisited(heard);
    const [listener, filter] = browser.tabs.onUpdated.addListener.mock.calls[0]! as [
      (...args: unknown[]) => void,
      unknown,
    ];
    expect(filter).toEqual({ properties: ["status"] });

    listener(7, { status: "loading" }, { ...tab, status: "loading" });
    listener(7, { status: "complete" }, tab);
    listener(8, { status: "complete" }, { ...tab, id: 8, cookieStoreId: "firefox-default", incognito: true });

    expect(heard.mock.calls).toEqual([
      [{ tabId: 7, containerId: "firefox-container-4", url: "https://example.com/", title: "Example", private: false }],
      [{ tabId: 8, containerId: undefined, url: "https://example.com/", title: "Example", private: true }],
    ]);
  });

  it("reports the favicon the tab shows when its page finished loading (ARC-100)", () => {
    const { visits } = new FirefoxAdapter();
    const heard = vi.fn();
    visits.onVisited(heard);
    const [listener] = browser.tabs.onUpdated.addListener.mock.calls[0]! as [(...args: unknown[]) => void];

    listener(7, { status: "complete" }, { ...tab, favIconUrl: "data:image/png;base64,SUNPTg==" });
    listener(7, { status: "complete" }, tab);

    expect(heard.mock.calls[0]![0]).toMatchObject({ favIconUrl: "data:image/png;base64,SUNPTg==" });
    expect(Object.keys(heard.mock.calls[1]![0] as object)).not.toContain("favIconUrl");
  });
});

describe("the Firefox adapter's favicon changes (ARC-101)", () => {
  it("reports a tab's new favicon with the address and container it shows, and listens for favicon changes only", () => {
    const { visits } = new FirefoxAdapter();
    const heard = vi.fn();
    visits.onFavicon(heard);
    const [listener, filter] = browser.tabs.onUpdated.addListener.mock.calls[0]! as [
      (...args: unknown[]) => void,
      unknown,
    ];
    expect(filter).toEqual({ properties: ["favIconUrl"] });

    listener(7, { favIconUrl: "data:image/png;base64,SUNPTg==" }, { ...tab, favIconUrl: "data:image/png;base64,SUNPTg==" });
    listener(8, { favIconUrl: undefined }, { ...tab, id: 8 });
    listener(9, { favIconUrl: "data:image/png;base64,SUNPTg==" }, { ...tab, id: 9, url: undefined });

    expect(heard.mock.calls).toEqual([
      [
        {
          tabId: 7,
          containerId: "firefox-container-4",
          url: "https://example.com/",
          private: false,
          favIconUrl: "data:image/png;base64,SUNPTg==",
        },
      ],
    ]);
  });
});

describe("the Firefox adapter's storage", () => {
  it("removes a key from storage.local", async () => {
    const { storage } = new FirefoxAdapter();
    browser.storage.local.remove.mockResolvedValue(undefined);

    await storage.remove("visited:space-1");

    expect(browser.storage.local.remove).toHaveBeenCalledWith("visited:space-1");
  });
});
