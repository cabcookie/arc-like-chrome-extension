import { describe, expect, it } from "vitest";
import type { SidebarState } from "../../../src/core/sidebar/state";
import { FIRST_WINDOW, withSplitPair } from "./pinned-pairs-started";

// ARC-96, choice 42: Pin split pair shows in the menu of a tab that a window
// of a pair shows, so the sidebar's state names the windows of every split
// pair, while the flag "split-pairs" is on.
const settled = () => new Promise((done) => setTimeout(done, 0));

describe("the windows of split pairs in the sidebar's state", () => {
  it("names both windows of an open pair while the flag is on", async () => {
    const { state, rightWindow } = await withSplitPair();

    expect((await state()).pairWindows.sort()).toEqual([FIRST_WINDOW, rightWindow].sort());
  });

  it("names none while the flag is off", async () => {
    const { state } = await withSplitPair({ flag: false });

    expect((await state()).pairWindows).toEqual([]);
  });

  it("names none once a window of the pair has closed", async () => {
    const { state, browser, rightWindow } = await withSplitPair();

    browser.splitPairs.closeWindow(rightWindow);

    expect((await state()).pairWindows).toEqual([]);
  });

  it("is sent to the sidebar again once an Option+click makes a pair", async () => {
    const { adapter, browser, space } = await withSplitPair();
    const sidebar = adapter.connectSidebar();
    const tab = browser.tabs.add("https://other.example/", space.containerId, { windowId: 30 });
    await settled();
    sidebar.posted.length = 0;

    await browser.splitPairs.click({
      url: "https://link.example/",
      area: { left: 0, top: 0, width: 1000, height: 800 },
      tab: { id: tab.id, windowId: 30, containerId: space.containerId, private: false },
    });
    await settled();

    const states = sidebar.posted.filter((m) => (m as { type: string }).type === "sidebarState") as { state: SidebarState }[];
    expect(states.at(-1)?.state.pairWindows).toContain(30);
  });
});
