import { describe, expect, it } from "vitest";
import { startCore } from "../../src/core/core";
import { FakeAdapter, reportsTo } from "./fake-browser";

// Requirement 7 (ARC-38): the copy-URL key writes the URL of the focused
// window's active tab to the clipboard.
async function pressCopyUrl(focusedTab: { url: string | undefined; private: boolean } | undefined) {
  const adapter = new FakeAdapter();
  await startCore(adapter);
  const sidebar = adapter.connectSidebar();
  adapter.browser.clipboard = "what the user copied before";
  adapter.browser.focusedTab = focusedTab;
  await adapter.browser.pressCommand("copy-url");
  return { clipboard: adapter.browser.clipboard, reports: reportsTo(sidebar) };
}

describe("copying the current URL", () => {
  it("writes the URL of the focused window's active tab to the clipboard", async () => {
    const browser = await pressCopyUrl({ url: "https://example.com/a?b=c#d", private: false });

    expect(browser.clipboard).toBe("https://example.com/a?b=c#d");
  });
});

describe("leaving the clipboard as it was", () => {
  it("does not copy in a private window", async () => {
    const browser = await pressCopyUrl({ url: "https://example.com/", private: true });

    expect(browser.clipboard).toBe("what the user copied before");
  });

  it.each(["about:blank", "about:newtab", "about:home", "about:privatebrowsing", "", undefined])(
    "does not copy a tab without a URL to paste (%s)",
    async (url) => {
      const browser = await pressCopyUrl({ url, private: false });

      expect(browser.clipboard).toBe("what the user copied before");
    },
  );

  it("does not copy when no window has focus", async () => {
    const browser = await pressCopyUrl(undefined);

    expect(browser.clipboard).toBe("what the user copied before");
  });
});

describe("telling the sidebar", () => {
  it("reports the copied link to the sidebar", async () => {
    const browser = await pressCopyUrl({ url: "https://example.com/", private: false });

    expect(browser.reports).toEqual([{ type: "linkCopied", url: "https://example.com/" }]);
  });

  it("reports nothing when nothing was copied", async () => {
    const browser = await pressCopyUrl({ url: "about:blank", private: false });

    expect(browser.reports).toEqual([]);
  });

  it("reports nothing when the browser refused the clipboard write", async () => {
    const adapter = new FakeAdapter();
    await startCore(adapter);
    const sidebar = adapter.connectSidebar();
    adapter.browser.focusedTab = { url: "https://example.com/", private: false };
    adapter.browser.clipboardRefuses = true;

    await expect(adapter.browser.pressCommand("copy-url")).rejects.toThrow();
    expect(reportsTo(sidebar)).toEqual([]);
  });
});

describe("timing", () => {
  // Firefox lets the extension write the clipboard only shortly after the key
  // press (spikes/copy-url/), so the copy waits for nothing else.
  it("copies while the Spaces are still starting", async () => {
    const adapter = new FakeAdapter();
    adapter.storage.get = () => new Promise(() => {});
    void startCore(adapter);
    adapter.browser.focusedTab = { url: "https://example.com/", private: false };

    await adapter.browser.pressCommand("copy-url");

    expect(adapter.browser.clipboard).toBe("https://example.com/");
  });
});
