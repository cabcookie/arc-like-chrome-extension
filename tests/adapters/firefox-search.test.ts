import { beforeEach, describe, expect, it, vi } from "vitest";

// The Firefox adapter's search (ARC-50), with the `browser` object replaced by
// a mock. search.query always takes Firefox's default engine, in Firefox 140
// ESR as in later releases; search.search could name another one.
const browser = vi.hoisted(() => ({
  search: { query: vi.fn(), search: vi.fn() },
}));

vi.mock("wxt/browser", () => ({ browser }));

const { FirefoxAdapter } = await import("../../src/adapters/firefox/adapter");

beforeEach(() => vi.resetAllMocks());

describe("the Firefox adapter's search", () => {
  it("shows the default engine's results in the tab", async () => {
    browser.search.query.mockResolvedValue(undefined);

    await new FirefoxAdapter().search.query(7, "firefox extensions");

    expect(browser.search.query).toHaveBeenCalledWith({ text: "firefox extensions", tabId: 7 });
    expect(browser.search.search).not.toHaveBeenCalled();
  });

  it("rejects when Firefox refuses the search", async () => {
    browser.search.query.mockRejectedValue(new Error("Invalid tab ID: 7"));

    await expect(new FirefoxAdapter().search.query(7, "firefox")).rejects.toThrow("Invalid tab ID");
  });
});
