import { describe, expect, it } from "vitest";
import { startCore } from "../../../src/core/core";
import type { PinnedEntry, PinnedFolder } from "../../../src/core/pinned/tree";
import type { SidebarState } from "../../../src/core/sidebar/state";
import { FakeAdapter } from "../fake-browser";
import { AREA, withSplitPair } from "./pinned-pairs-started";

// ARC-93, choice 49: a pinned pair's tabs are bound tabs, so a Firefox
// restart finds them again by URL in their container (ARC-32). storage.local
// gets nothing new and no `sessions` permission is needed.
describe("a pinned split pair after a Firefox restart", () => {
  it("finds both tabs again, and opening the pair tiles them without opening a page twice", async () => {
    const { adapter, browser, leftTab } = await withSplitPair();
    const { pairId } = (await adapter.send({ type: "pinSplitPair", tabId: leftTab })) as { pairId: string };

    browser.restart();
    const again = new FakeAdapter(browser);
    await startCore(again);
    const state = (await again.send({ type: "sidebarState" })) as SidebarState;

    const folder = state.pinned.children.find((node) => node.id === pairId) as PinnedFolder;
    expect(folder.pair).toEqual({ name: "Docs + Mail" });
    const [left, right] = folder.children as PinnedEntry[];
    expect(browser.tabs.open.get(left!.tabId!)?.url).toBe("https://docs.example/");
    expect(browser.tabs.open.get(right!.tabId!)?.url).toBe("https://mail.example/");

    const windows = browser.splitPairs.windows.length;
    await again.send({ type: "openSplitPair", pairId, area: AREA });
    expect(browser.splitPairs.windows).toHaveLength(windows);
  });
});
