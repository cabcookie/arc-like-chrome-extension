import { describe, expect, it } from "vitest";
import { startCore } from "../../src/core/core";
import { FakeAdapter } from "./fake-browser";

// Requirement 7 (ARC-38): the copy-URL key writes the URL of the focused
// window's active tab to the clipboard.
async function pressCopyUrl(focusedTab: { url: string | undefined; private: boolean } | undefined) {
  const adapter = new FakeAdapter();
  await startCore(adapter);
  adapter.browser.clipboard = "what the user copied before";
  adapter.browser.focusedTab = focusedTab;
  await adapter.browser.pressCommand("copy-url");
  return adapter.browser;
}

describe("copying the current URL", () => {
  it("writes the URL of the focused window's active tab to the clipboard", async () => {
    const browser = await pressCopyUrl({ url: "https://example.com/a?b=c#d", private: false });

    expect(browser.clipboard).toBe("https://example.com/a?b=c#d");
  });
});
