import { beforeEach, describe, expect, it, vi } from "vitest";

// The Firefox adapter's side of the command bar over a web page (ARC-94),
// with the `browser` object replaced by mocks: the overlay injected with
// `scripting`, the script that takes ⌘L registered at run time, and the
// messages the command bar's scripts in a page send.
const browser = vi.hoisted(() => ({
  scripting: {
    executeScript: vi.fn(),
    registerContentScripts: vi.fn(),
    unregisterContentScripts: vi.fn(),
    getRegisteredContentScripts: vi.fn(),
  },
  runtime: { onMessage: { addListener: vi.fn() } },
  tabs: { sendMessage: vi.fn() },
}));

vi.mock("wxt/browser", () => ({ browser }));

const { FirefoxAdapter } = await import("../../src/adapters/firefox/adapter");

beforeEach(() => vi.resetAllMocks());

describe("the Firefox adapter's overlay", () => {
  const { commandBar } = new FirefoxAdapter();

  it("injects the overlay's script into the tab and answers whether its field got the keyboard", async () => {
    browser.scripting.executeScript.mockResolvedValue([{ result: true }]);
    await expect(commandBar.showOverlay(7)).resolves.toBe(true);
    expect(browser.scripting.executeScript).toHaveBeenCalledWith({
      target: { tabId: 7 },
      files: ["/content-scripts/command-bar-overlay.js"],
    });

    browser.scripting.executeScript.mockResolvedValue([{ result: false }]);
    await expect(commandBar.showOverlay(7)).resolves.toBe(false);
  });

  it("answers false where Firefox refuses the script", async () => {
    browser.scripting.executeScript.mockRejectedValue(new Error("Missing host permission for the tab"));

    await expect(commandBar.showOverlay(7)).resolves.toBe(false);
  });
});

describe("the Firefox adapter's script that takes ⌘L", () => {
  const { commandBar } = new FirefoxAdapter();

  it("registers it for every page, not across sessions, when it runs nowhere yet", async () => {
    browser.scripting.getRegisteredContentScripts.mockResolvedValue([]);

    await commandBar.watchCommandKey(true);

    expect(browser.scripting.registerContentScripts).toHaveBeenCalledWith([
      {
        id: "command-key",
        js: ["content-scripts/command-key.js"],
        matches: ["<all_urls>"],
        runAt: "document_start",
        persistAcrossSessions: false,
      },
    ]);
  });

  it("unregisters it when the flag goes off, and leaves it as it is otherwise", async () => {
    browser.scripting.getRegisteredContentScripts.mockResolvedValue([{ id: "command-key" }]);
    await commandBar.watchCommandKey(true);
    expect(browser.scripting.registerContentScripts).not.toHaveBeenCalled();

    await commandBar.watchCommandKey(false);
    expect(browser.scripting.unregisterContentScripts).toHaveBeenCalledWith({ ids: ["command-key"] });
  });
});

describe("the Firefox adapter's messages from the command bar's scripts in a page", () => {
  const listen = (listener: (tab: unknown) => void) => {
    new FirefoxAdapter().commandBar.onCommandKey(listener);
    return browser.runtime.onMessage.addListener.mock.calls[0]![0] as (
      message: unknown,
      sender: { tab?: { id?: number; url?: string } },
    ) => Promise<unknown> | undefined;
  };

  it("hands ⌘L in a page to the listener with the page's tab", async () => {
    const listener = vi.fn();
    const received = listen(listener);

    await received({ type: "commandKey" }, { tab: { id: 7, url: "https://example.com/" } });

    expect(listener).toHaveBeenCalledWith({ id: 7, url: "https://example.com/" });
  });

  it("passes the bar page's request to close the overlay on to its tab", async () => {
    const listener = vi.fn();
    const received = listen(listener);
    browser.tabs.sendMessage.mockResolvedValue(undefined);

    await received({ type: "closeCommandBarOverlay" }, { tab: { id: 7 } });

    expect(browser.tabs.sendMessage).toHaveBeenCalledWith(7, { type: "closeCommandBarOverlay" });
    expect(listener).not.toHaveBeenCalled();
  });

  it("leaves every other message to the other listeners", () => {
    const received = listen(vi.fn());

    expect(received({ type: "searchSpace", query: "x", limit: 8 }, { tab: { id: 7 } })).toBeUndefined();
  });
});
