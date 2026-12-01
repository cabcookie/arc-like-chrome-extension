import { afterEach, describe, expect, it, vi } from "vitest";
import { reportsTo } from "../fake-browser";
import { AREA, FIRST_WINDOW, withSplitPair } from "./pinned-pairs-started";

// ARC-93, choice 46: Unpin split pair deletes the pair's folder and both
// bookmarks; the tabs stay open as a pair of temporary tabs. Undo, within
// 5 s, makes them again in the same place with the same name and binds both
// tabs.
async function withPinnedPair() {
  const started = await withSplitPair();
  const { adapter, browser, space, leftTab } = started;
  const before = browser.add(space.folderId, "Before", "https://before.example/");
  const { pairId } = (await adapter.send({ type: "pinSplitPair", tabId: leftTab })) as { pairId: string };
  browser.add(space.folderId, "After", "https://after.example/");
  browser.move(pairId, space.folderId, 1);
  const sidebar = adapter.connectSidebar();
  const unpin = () => adapter.send({ type: "unpinSplitPair", pairId });
  const undo = (entryId = pairId) => adapter.send({ type: "undoUnpin", entryId }) as Promise<{ entryId: string }>;
  return { ...started, before, pairId, sidebar, unpin, undo };
}

afterEach(() => {
  vi.useRealTimers();
});

describe("Unpin split pair", () => {
  it("deletes the pair's folder and both bookmarks, and nothing else", async () => {
    const { browser, space, pairId, unpin } = await withPinnedPair();
    const leftId = browser.children(pairId)[0]!.id;

    await unpin();

    expect(browser.nodes.has(pairId)).toBe(false);
    expect(browser.nodes.has(leftId)).toBe(false);
    expect(browser.children(space.folderId).map((n) => n.title)).toEqual(["Before", "After"]);
  });

  it("leaves both tabs open as temporary tabs, still a pair", async () => {
    const { browser, core, leftTab, rightTab, rightWindow, space, unpin } = await withPinnedPair();

    await unpin();

    expect(core.temporaryTabs.list().map((t) => t.id).sort()).toEqual([leftTab, rightTab].sort());
    await browser.splitPairs.click({
      url: "https://link.example/",
      area: AREA,
      tab: { id: leftTab, windowId: FIRST_WINDOW, containerId: space.containerId, private: false },
    });
    expect(browser.splitPairs.tabs.at(-1)).toMatchObject({ windowId: rightWindow });
  });

  it("offers the undo bar for 5 seconds", async () => {
    const { sidebar, pairId, unpin } = await withPinnedPair();
    const now = Date.now();

    await unpin();

    const report = reportsTo(sidebar).find((r) => (r as { type: string }).type === "unpinned") as {
      entryId: string;
      title: string;
      undoUntil: number;
    };
    expect(report).toMatchObject({ entryId: pairId, title: "Docs + Mail" });
    expect(report.undoUntil - now).toBeGreaterThanOrEqual(5_000);
    expect(report.undoUntil - now).toBeLessThan(6_000);
  });

  it("is undone: the folder and both bookmarks come back in the same place, with the same name, and bind both tabs", async () => {
    const { browser, core, space, before, leftTab, rightTab, unpin, undo, pairIn } = await withPinnedPair();
    await unpin();

    const { entryId } = await undo();

    expect(browser.children(space.folderId).map((n) => n.id)).toEqual([before, entryId, expect.any(String)]);
    expect(browser.nodes.get(entryId)!.title).toBe("◫ Docs + Mail");
    expect(browser.children(entryId).map(({ title, url }) => ({ title, url }))).toEqual([
      { title: "Docs", url: "https://docs.example/" },
      { title: "Mail", url: "https://mail.example/" },
    ]);
    const { folder, left, right } = await pairIn(entryId);
    expect(folder.pair).toEqual({ name: "Docs + Mail" });
    expect([left.tabId, right.tabId]).toEqual([leftTab, rightTab]);
    expect(core.temporaryTabs.list()).toEqual([]);
  });

  it("comes back closed for a page whose tab closed in the meantime", async () => {
    const { browser, rightTab, unpin, undo, pairIn } = await withPinnedPair();
    await unpin();
    browser.tabs.close(rightTab);

    const { entryId } = await undo();

    expect((await pairIn(entryId)).right).toMatchObject({ open: false, url: "https://mail.example/" });
  });

  it("cannot be undone after 5 seconds", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const { browser, pairId, unpin, undo } = await withPinnedPair();
    await unpin();

    vi.setSystemTime(Date.now() + 5_001);

    await expect(undo()).rejects.toThrow();
    expect(browser.nodes.has(pairId)).toBe(false);
  });

  it("is undone once only", async () => {
    const { browser, space, unpin, undo } = await withPinnedPair();
    await unpin();
    await undo();

    await expect(undo()).rejects.toThrow();
    expect(browser.children(space.folderId)).toHaveLength(3);
  });

  it("refuses a folder that is no pair, and refuses while the flag is off", async () => {
    const { adapter, browser, space, pairId } = await withPinnedPair();
    const plain = browser.add(space.folderId, "Plain");

    await expect(adapter.send({ type: "unpinSplitPair", pairId: plain })).rejects.toThrow();
    await adapter.send({ type: "setExperimental", on: false });
    await expect(adapter.send({ type: "unpinSplitPair", pairId })).rejects.toThrow();
    expect(browser.nodes.has(pairId)).toBe(true);
  });
});

describe("removing one bookmark of a pinned pair through Firefox", () => {
  it("makes the folder an ordinary folder, its other page a pinned tab, and the undo brings the pair back", async () => {
    const { adapter, browser, pairId, rightTab, pairIn, state } = await withPinnedPair();
    const [, right] = browser.children(pairId);

    browser.removeTree(right!.id);

    const folder = (await state()).pinned.children.find((n) => n.id === pairId)!;
    expect(folder).not.toHaveProperty("pair");
    const { entryId } = (await adapter.send({ type: "undoUnpin", entryId: right!.id })) as { entryId: string };
    const back = await pairIn(pairId);
    expect(back.folder.pair).toEqual({ name: "Docs + Mail" });
    expect(back.right).toMatchObject({ id: entryId, tabId: rightTab });
  });
});
