import { beforeEach, describe, expect, it, vi } from "vitest";

// The command bar page's end of its messages to the core (ARC-91), with the
// `browser` object replaced by a mock: each request becomes the core's
// message of ARC-79 or the bar's state request.
const browser = vi.hoisted(() => ({ runtime: { sendMessage: vi.fn() } }));

vi.mock("wxt/browser", () => ({ browser }));

const { FirefoxCommandBarChannel } = await import("../../src/adapters/firefox/command-bar-page");

beforeEach(() => vi.resetAllMocks());

describe("the command bar page's channel to the core", () => {
  const channel = new FirefoxCommandBarChannel();

  it("asks for the bar's state", async () => {
    browser.runtime.sendMessage.mockResolvedValue({ on: true, space: "Work", engine: "DuckDuckGo" });

    await expect(channel.barState()).resolves.toEqual({ on: true, space: "Work", engine: "DuckDuckGo" });
    expect(browser.runtime.sendMessage).toHaveBeenCalledWith({ type: "commandBarState" });
  });

  it("searches the active Space", async () => {
    browser.runtime.sendMessage.mockResolvedValue([]);

    await expect(channel.search("club", 8)).resolves.toEqual([]);
    expect(browser.runtime.sendMessage).toHaveBeenCalledWith({ type: "searchSpace", query: "club", limit: 8 });
  });

  it("opens a result", async () => {
    browser.runtime.sendMessage.mockResolvedValue(undefined);

    await channel.open({ kind: "tab", tabId: 12 });

    expect(browser.runtime.sendMessage).toHaveBeenCalledWith({ type: "openSearchResult", result: { kind: "tab", tabId: 12 } });
  });
});
