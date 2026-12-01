import { describe, expect, it } from "vitest";
import type { PinnedEntry, PinnedFolder } from "../../../src/core/pinned/tree";
import { reportsTo } from "../fake-browser";
import { withSplitPair } from "./pinned-pairs-started";

// ARC-102, choice 46: ⌘D on a page of a pinned pair opens Firefox's Edit
// bookmark on that page's bookmark alone, and its Remove deletes only that
// bookmark. The folder then holds one bookmark and is no pair; the undo bar
// brings the page back, and the pair with it.
async function withPinnedPair({ flag = true }: { flag?: boolean } = {}) {
  const started = await withSplitPair();
  const { adapter, browser, core, space, leftTab, rightTab } = started;
  const before = browser.add(space.folderId, "Before", "https://before.example/");
  const { pairId } = (await adapter.send({ type: "pinSplitPair", tabId: leftTab })) as { pairId: string };
  browser.add(space.folderId, "After", "https://after.example/");
  browser.move(pairId, space.folderId, 1);
  const [leftId, rightId] = browser.children(pairId).map((node) => node.id) as [string, string];
  if (!flag) await adapter.send({ type: "setExperimental", on: false });
  const sidebar = adapter.connectSidebar();
  /** Firefox's Remove in its Edit bookmark panel, on the right page's bookmark. */
  const removeRight = async () => {
    browser.removeTree(rightId);
    await expect.poll(() => core.pinned.isBoundTab(rightTab)).toBe(false);
  };
  const undo = (entryId = rightId) => adapter.send({ type: "undoUnpin", entryId }) as Promise<{ entryId: string }>;
  const folderIn = async (id: string) =>
    (await started.state()).pinned.children.find((node) => node.id === id) as PinnedFolder;
  return { ...started, before, pairId, leftId, rightId, leftTab, rightTab, sidebar, removeRight, undo, folderIn };
}

describe("Firefox's Remove on one page of a pinned pair", () => {
  it("deletes that page's bookmark alone: the folder keeps its name and the other page", async () => {
    const { browser, space, before, pairId, leftId, removeRight } = await withPinnedPair();

    await removeRight();

    expect(browser.children(space.folderId).map((n) => n.id)).toEqual([before, pairId, expect.any(String)]);
    expect(browser.nodes.get(pairId)!.title).toBe("◫ Docs + Mail");
    expect(browser.children(pairId).map((n) => n.id)).toEqual([leftId]);
  });

  it("shows the folder with the pair's name, without the sign, and no longer as a pair", async () => {
    const { pairId, removeRight, folderIn } = await withPinnedPair();

    await removeRight();

    const folder = await folderIn(pairId);
    expect(folder.title).toBe("Docs + Mail");
    expect(folder.pair).toBeUndefined();
  });

  it("shows the other page as a pinned tab in that folder, still bound to its tab", async () => {
    const { pairId, leftId, leftTab, removeRight, folderIn } = await withPinnedPair();

    await removeRight();

    const [left, ...rest] = (await folderIn(pairId)).children as PinnedEntry[];
    expect(rest).toEqual([]);
    expect(left).toMatchObject({ kind: "entry", id: leftId, title: "Docs", open: true, tabId: leftTab });
  });

  it("keeps the removed page's tab open as a temporary tab", async () => {
    const { browser, core, rightTab, removeRight } = await withPinnedPair();

    await removeRight();

    expect(browser.tabs.open.has(rightTab)).toBe(true);
    expect(core.temporaryTabs.list().map((t) => t.id)).toEqual([rightTab]);
  });

  it("offers the undo bar for 5 seconds", async () => {
    const { sidebar, rightId, rightTab, removeRight } = await withPinnedPair();
    const now = Date.now();

    await removeRight();

    const report = reportsTo(sidebar).find((r) => (r as { type: string }).type === "unpinned") as {
      entryId: string;
      tabId: number;
      undoUntil: number;
    };
    expect(report).toMatchObject({ entryId: rightId, tabId: rightTab });
    expect(report.undoUntil - now).toBeGreaterThanOrEqual(5_000);
    expect(report.undoUntil - now).toBeLessThan(6_000);
  });

  it("is undone: the page's bookmark comes back in its place, the folder is a pair again, and its tab is bound again", async () => {
    const { browser, pairId, leftId, rightTab, removeRight, undo, folderIn } = await withPinnedPair();
    await removeRight();

    const { entryId } = await undo();

    expect(browser.nodes.get(pairId)!.title).toBe("◫ Docs + Mail");
    expect(browser.children(pairId).map(({ id, title, url }) => ({ id, title, url }))).toEqual([
      { id: leftId, title: "Docs", url: "https://docs.example/" },
      { id: entryId, title: "Mail", url: "https://mail.example/" },
    ]);
    const folder = await folderIn(pairId);
    expect(folder.pair).toEqual({ name: "Docs + Mail" });
    expect(folder.children[1]).toMatchObject({ id: entryId, open: true, tabId: rightTab });
  });

  it("is undone at the left page's place when the left page was removed", async () => {
    const { browser, core, pairId, leftId, leftTab, rightId, adapter, folderIn } = await withPinnedPair();
    browser.removeTree(leftId);
    await expect.poll(() => core.pinned.isBoundTab(leftTab)).toBe(false);

    const { entryId } = (await adapter.send({ type: "undoUnpin", entryId: leftId })) as { entryId: string };

    expect(browser.children(pairId).map((n) => n.id)).toEqual([entryId, rightId]);
    expect((await folderIn(pairId)).pair).toEqual({ name: "Docs + Mail" });
  });

  it("deletes no other bookmark, before or after the undo", async () => {
    const { browser, space, pairId, leftId, removeRight, undo } = await withPinnedPair();
    const ids = () => [...browser.nodes.keys()].sort();
    const kept = ids().filter((id) => id !== browser.children(pairId)[1]!.id);

    await removeRight();
    expect(ids()).toEqual(kept);

    await undo();
    expect(ids()).toEqual(expect.arrayContaining(kept));
    expect(browser.children(space.folderId)).toHaveLength(3);
    expect(browser.children(pairId)[0]!.id).toBe(leftId);
  });

  it("shows the folder's whole name, sign included, while the flag is off", async () => {
    const { pairId, removeRight, folderIn } = await withPinnedPair({ flag: false });

    await removeRight();

    expect((await folderIn(pairId)).title).toBe("◫ Docs + Mail");
  });
});
