import { describe, expect, it } from "vitest";
import { withSplitPair } from "./pinned-pairs-started";

// ARC-93, choices 42 and 43: Pin split pair pins the two pages the pair's
// windows show as one folder "◫ {left} + {right}" at the end of the Space's
// pinned tabs, and binds both tabs without reloading.
describe("Pin split pair", () => {
  it("makes the pair's folder at the end of the Space's pinned tabs, with the left page's bookmark, then the right page's", async () => {
    const { adapter, browser, space, leftTab } = await withSplitPair();
    const first = browser.add(space.folderId, "First", "https://first.example/");

    const { pairId } = (await adapter.send({ type: "pinSplitPair", tabId: leftTab })) as { pairId: string };

    expect(browser.children(space.folderId).map((n) => n.id)).toEqual([first, pairId]);
    expect(browser.nodes.get(pairId)).toMatchObject({ title: "◫ Docs + Mail" });
    expect(browser.children(pairId).map(({ title, url }) => ({ title, url }))).toEqual([
      { title: "Docs", url: "https://docs.example/" },
      { title: "Mail", url: "https://mail.example/" },
    ]);
  });

  it("pins the same pair from a tab of either window", async () => {
    const { adapter, browser, rightTab } = await withSplitPair();

    const { pairId } = (await adapter.send({ type: "pinSplitPair", tabId: rightTab })) as { pairId: string };

    expect(browser.children(pairId).map((n) => n.title)).toEqual(["Docs", "Mail"]);
  });

  it("binds both tabs without reloading them: they leave the temporary tabs", async () => {
    const { adapter, browser, core, leftTab, rightTab, pairIn } = await withSplitPair();
    expect(core.temporaryTabs.list().map((t) => t.id).sort()).toEqual([leftTab, rightTab].sort());

    const { pairId } = (await adapter.send({ type: "pinSplitPair", tabId: leftTab })) as { pairId: string };

    expect(core.temporaryTabs.list()).toEqual([]);
    const { folder, left, right } = await pairIn(pairId);
    expect(folder.pair).toEqual({ name: "Docs + Mail" });
    expect(left).toMatchObject({ open: true, tabId: leftTab, drifted: false });
    expect(right).toMatchObject({ open: true, tabId: rightTab, drifted: false });
    expect(browser.tabList.reloaded).toEqual([]);
  });

  it("pins the pages the windows show at that moment", async () => {
    const { adapter, browser, space, rightWindow } = await withSplitPair();
    const other = browser.tabs.add("https://news.example/", space.containerId, { windowId: rightWindow });
    browser.tabs.retitle(other.id, "News");

    const { pairId } = (await adapter.send({ type: "pinSplitPair", tabId: other.id })) as { pairId: string };

    expect(browser.children(pairId).map((n) => n.title)).toEqual(["Docs", "News"]);
  });

  it("refuses a tab whose window is in no split pair", async () => {
    const { adapter, browser, space } = await withSplitPair();
    const alone = browser.tabs.add("https://alone.example/", space.containerId, { windowId: 3 });

    await expect(adapter.send({ type: "pinSplitPair", tabId: alone.id })).rejects.toThrow();
    expect(browser.children(space.folderId)).toEqual([]);
  });

  it("refuses while the flag is off", async () => {
    const { adapter, browser, space, leftTab } = await withSplitPair({ flag: false });

    await expect(adapter.send({ type: "pinSplitPair", tabId: leftTab })).rejects.toThrow();
    expect(browser.children(space.folderId)).toEqual([]);
  });

  it("leaves Pin tab pinning one tab of a pair alone", async () => {
    const { adapter, browser, space, leftTab, core } = await withSplitPair();

    await adapter.send({ type: "pinTab", tabId: leftTab });

    expect(browser.children(space.folderId).map((n) => n.title)).toEqual(["Docs"]);
    expect(core.temporaryTabs.list()).toHaveLength(1);
  });
});

describe("Pin split pair on a page pinned already", () => {
  it("gives the pair a bookmark of its own, and leaves the pinned tab where it was, closed and unchanged", async () => {
    const { adapter, browser, space, leftTab, state, pairIn } = await withSplitPair();
    const before = browser.add(space.folderId, "Before", "https://before.example/");
    const { entryId } = (await adapter.send({ type: "pinTab", tabId: leftTab })) as { entryId: string };
    const after = browser.add(space.folderId, "After", "https://after.example/");

    const { pairId } = (await adapter.send({ type: "pinSplitPair", tabId: leftTab })) as { pairId: string };

    expect(browser.children(space.folderId).map((n) => n.id)).toEqual([before, entryId, after, pairId]);
    expect(browser.nodes.get(entryId)).toMatchObject({ title: "Docs", url: "https://docs.example/", parentId: space.folderId });
    const pinnedTab = (await state()).pinned.children[1]!;
    expect(pinnedTab).toMatchObject({ id: entryId, open: false });
    expect((await pairIn(pairId)).left).toMatchObject({ open: true, tabId: leftTab });
  });
});
