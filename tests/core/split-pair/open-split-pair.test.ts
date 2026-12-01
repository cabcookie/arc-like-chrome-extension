import { describe, expect, it } from "vitest";
import { AREA, FIRST_WINDOW, LEFT, RIGHT, withSplitPair } from "./pinned-pairs-started";

// ARC-93, choices 44 and 48: opening a pinned pair shows both pages tiled on
// the screen of the window that asked, the left page on the left. The pair
// keeps no window bounds.
async function withPinnedPair() {
  const started = await withSplitPair();
  const { adapter, leftTab } = started;
  const { pairId } = (await adapter.send({ type: "pinSplitPair", tabId: leftTab })) as { pairId: string };
  const open = () => adapter.send({ type: "openSplitPair", pairId, area: AREA });
  return { ...started, pairId, open };
}

describe("opening a pinned split pair", () => {
  it("brings both open tabs' windows to the front, each with its tab, and tiles them", async () => {
    const { browser, open, leftTab, rightTab, rightWindow } = await withPinnedPair();
    browser.splitPairs.placed = [];

    await open();

    expect(browser.tabs.focused).toBe(rightTab);
    expect(browser.tabList.open.get(leftTab)!.active).toBe(true);
    expect(browser.splitPairs.placed).toEqual([
      { windowId: FIRST_WINDOW, bounds: LEFT },
      { windowId: rightWindow, bounds: RIGHT },
    ]);
    expect(browser.splitPairs.windows).toHaveLength(1);
  });

  it("opens each closed page in a new window in the Space's container, tiled, and binds its tab", async () => {
    const { browser, open, leftTab, rightTab, space, pairId, pairIn } = await withPinnedPair();
    browser.tabs.close(leftTab);
    browser.tabs.close(rightTab);
    browser.splitPairs.windows = [];

    await open();

    expect(browser.splitPairs.windows.map(({ url, containerId, bounds }) => ({ url, containerId, bounds }))).toEqual([
      { url: "https://docs.example/", containerId: space.containerId, bounds: LEFT },
      { url: "https://mail.example/", containerId: space.containerId, bounds: RIGHT },
    ]);
    const { left, right } = await pairIn(pairId);
    const [leftWindow, rightWindow] = browser.splitPairs.windows.map((w) => w.id);
    expect(browser.tabs.open.get(left.tabId!)).toMatchObject({ windowId: leftWindow, url: "https://docs.example/" });
    expect(browser.tabs.open.get(right.tabId!)).toMatchObject({ windowId: rightWindow, url: "https://mail.example/" });
  });

  it("opens only the closed page again, and tiles it beside the open one", async () => {
    const { browser, open, rightTab, space, pairId, pairIn } = await withPinnedPair();
    browser.tabs.close(rightTab);
    browser.splitPairs.windows = [];
    browser.splitPairs.placed = [];

    await open();

    expect(browser.splitPairs.windows).toEqual([
      expect.objectContaining({ url: "https://mail.example/", containerId: space.containerId, bounds: RIGHT }),
    ]);
    expect(browser.splitPairs.placed).toContainEqual({ windowId: FIRST_WINDOW, bounds: LEFT });
    expect((await pairIn(pairId)).right.open).toBe(true);
  });

  it("moves the right page's tab into a new window when both tabs sit in one window", async () => {
    const { browser, open, leftTab, rightTab } = await withPinnedPair();
    browser.tabs.open.set(rightTab, { ...browser.tabs.open.get(rightTab)!, windowId: FIRST_WINDOW });
    browser.splitPairs.placed = [];

    await open();

    expect(browser.splitPairs.moved).toEqual([{ tabId: rightTab, windowId: expect.any(Number), bounds: RIGHT }]);
    expect(browser.splitPairs.placed).toContainEqual({ windowId: FIRST_WINDOW, bounds: LEFT });
    expect(browser.tabs.open.get(leftTab)!.windowId).toBe(FIRST_WINDOW);
    expect(browser.tabList.reloaded).toEqual([]);
  });

  it("makes the two windows a pair: an Option+click in the left one opens in the right one", async () => {
    const { browser, open, leftTab, rightTab, rightWindow: closed, space } = await withPinnedPair();
    browser.tabs.close(rightTab);
    browser.splitPairs.closeWindow(closed);
    await open();
    const rightWindow = browser.splitPairs.windows.at(-1)!.id;
    const windows = browser.splitPairs.windows.length;

    await browser.splitPairs.click({
      url: "https://link.example/",
      area: AREA,
      tab: { id: leftTab, windowId: FIRST_WINDOW, containerId: space.containerId, private: false },
    });

    expect(browser.splitPairs.windows).toHaveLength(windows);
    expect(browser.splitPairs.tabs.at(-1)).toMatchObject({ windowId: rightWindow, url: "https://link.example/" });
  });

  it("still opens both pages where the browser lets no window be placed", async () => {
    const { browser, open, leftTab, rightTab, pairId, pairIn } = await withPinnedPair();
    browser.tabs.close(leftTab);
    browser.tabs.close(rightTab);
    browser.splitPairs.placeRefuses = true;

    await open();

    const { left, right } = await pairIn(pairId);
    expect([left.open, right.open]).toEqual([true, true]);
  });

  it("keeps no window bounds, and storage.local gets no new key", async () => {
    const before = await withSplitPair();
    const keys = [...before.browser.storage.keys()].sort();
    const { browser, open } = await withPinnedPair();

    await open();

    expect([...browser.storage.keys()].sort()).toEqual(keys);
  });

  it("refuses a folder that is no pair, and refuses while the flag is off", async () => {
    const { adapter, browser, space, pairId } = await withPinnedPair();
    const folder = browser.add(space.folderId, "Plain");
    browser.add(folder, "A", "https://a.example/");
    browser.add(folder, "B", "https://b.example/");

    await expect(adapter.send({ type: "openSplitPair", pairId: folder, area: AREA })).rejects.toThrow();
    await adapter.send({ type: "setExperimental", on: false });
    await expect(adapter.send({ type: "openSplitPair", pairId, area: AREA })).rejects.toThrow();
  });
});
