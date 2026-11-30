import { describe, expect, it } from "vitest";
import { BrowserSession } from "../../src/core/browser-session";
import { FakeAdapter, FakeBrowser } from "./fake-browser";

// Whether the tab ids an earlier core stored are still Firefox's (ARC-32).

describe("the tab ids an earlier core stored", () => {
  it("are kept when the background script restarts while Firefox runs", async () => {
    const browser = new FakeBrowser();
    await new BrowserSession(new FakeAdapter(browser)).tabIdsKept();
    browser.stopCore();

    await expect(new BrowserSession(new FakeAdapter(browser)).tabIdsKept()).resolves.toBe(true);
  });

  it("are kept when the extension reloads or updates while Firefox runs", async () => {
    const browser = new FakeBrowser();
    await new BrowserSession(new FakeAdapter(browser)).tabIdsKept();
    browser.reloadExtension();

    await expect(new BrowserSession(new FakeAdapter(browser)).tabIdsKept()).resolves.toBe(true);
  });

  it("are gone when Firefox restarted", async () => {
    const browser = new FakeBrowser();
    await new BrowserSession(new FakeAdapter(browser)).tabIdsKept();
    browser.restart();

    await expect(new BrowserSession(new FakeAdapter(browser)).tabIdsKept()).resolves.toBe(false);
  });

  it("count as gone when Firefox reports nothing and storage.session holds no marker", async () => {
    const browser = new FakeBrowser();
    browser.startReport = undefined;

    await expect(new BrowserSession(new FakeAdapter(browser), { wait: 10 }).tabIdsKept()).resolves.toBe(false);
  });

  it("mark storage.session, so a later start of the background script knows Firefox ran on", async () => {
    const browser = new FakeBrowser();
    browser.restart();
    await new BrowserSession(new FakeAdapter(browser)).tabIdsKept();

    expect(browser.session.size).toBe(1);
  });
});
