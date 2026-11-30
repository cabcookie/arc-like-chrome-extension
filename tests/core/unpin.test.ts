import { afterEach, describe, expect, it, vi } from "vitest";
import { startCore } from "../../src/core/core";
import { FakeAdapter, reportsTo } from "./fake-browser";

// Unpinning (requirement 3, ARC-13, ARC-37): removing a bound entry's bookmark
// keeps its tab open as a temporary tab, and can be undone for 5 seconds.

afterEach(() => vi.useRealTimers());

/** A started core with the Space Work and three entries, the middle one, "Guide", open as its bound tab. */
async function withBoundEntry() {
  const adapter = new FakeAdapter();
  const { browser } = adapter;
  const core = await startCore(adapter);
  const work = await core.spaces.create({ name: "Work", color: "blue" });
  // The core starts with "Personal"; the test works in its own Space.
  await core.spaces.switchTo(work.id);
  // The switch opened a new tab in the empty Space (ARC-39); the test needs none.
  for (const id of [...browser.tabList.open.keys()]) browser.tabList.close(id);
  const reading = browser.add(work.folderId, "Reading");
  const first = browser.add(reading, "First", "https://first.example/");
  const guide = browser.add(reading, "Guide", "https://docs.example/guide");
  const last = browser.add(reading, "Last", "https://last.example/");
  await core.pinned.open(guide);
  const [tabId] = browser.tabs.open.keys();
  const sidebar = adapter.connectSidebar();
  return { adapter, browser, core, work, reading, first, guide, last, tabId: tabId!, sidebar };
}

/** Lets the core's queued work run. */
const settled = () => new Promise((done) => setTimeout(done, 0));

describe("removing a bound entry's bookmark", () => {
  it("keeps the tab open and moves it to the temporary tabs", async () => {
    const { browser, core, guide, tabId } = await withBoundEntry();

    browser.removeTree(guide);

    await expect.poll(() => core.pinned.isBoundTab(tabId)).toBe(false);
    expect(browser.tabs.open.has(tabId)).toBe(true);
    expect(core.temporaryTabs.list().map((t) => t.id)).toEqual([tabId]);
  });

  it("reports the unpin to the sidebar, with the time its undo ends", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: 1_000_000 });
    const { browser, guide, tabId, sidebar } = await withBoundEntry();

    browser.removeTree(guide);

    await expect.poll(() => reportsTo(sidebar)).toEqual([
      { type: "unpinned", entryId: guide, tabId, title: "Guide", undoUntil: 1_005_000 },
    ]);
  });

  it("can be undone: the bookmark comes back in its folder at its place, bound to the tab again", async () => {
    const { adapter, browser, core, reading, first, guide, last, tabId, sidebar } = await withBoundEntry();
    browser.removeTree(guide);
    await expect.poll(() => core.pinned.isBoundTab(tabId)).toBe(false);

    const answer = (await adapter.send({ type: "undoUnpin", entryId: guide })) as { entryId: string };

    const [, restored, ...rest] = browser.children(reading);
    expect(browser.children(reading).map((n) => n.id)).toEqual([first, answer.entryId, last]);
    expect(rest).toHaveLength(1);
    expect(restored).toMatchObject({ title: "Guide", url: "https://docs.example/guide" });
    expect(core.pinned.isBoundTab(tabId)).toBe(true);
    expect(core.temporaryTabs.list()).toEqual([]);
    expect(reportsTo(sidebar).at(-1)).toEqual({ type: "pinned", entryId: answer.entryId, tabId });
  });

  it("is undone without a binding when the tab closed meanwhile", async () => {
    const { browser, core, reading, guide, tabId } = await withBoundEntry();
    browser.removeTree(guide);
    await settled();
    browser.tabs.close(tabId);

    const restored = await core.pinned.undoUnpin(guide);

    expect(browser.nodes.get(restored)).toMatchObject({ parentId: reading, title: "Guide" });
    expect(await core.pinned.tree()).toMatchObject({
      children: [{ children: [{}, { id: restored, open: false }, {}] }],
    });
  });

  it("can no longer be undone after 5 seconds", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: 1_000_000 });
    const { browser, core, reading, guide } = await withBoundEntry();
    browser.removeTree(guide);
    await settled();

    vi.setSystemTime(1_005_001);

    await expect(core.pinned.undoUnpin(guide)).rejects.toThrow(/undo/i);
    expect(browser.children(reading)).toHaveLength(2);
  });

  it("can be undone only once", async () => {
    const { browser, core, reading, guide } = await withBoundEntry();
    browser.removeTree(guide);
    await settled();

    await core.pinned.undoUnpin(guide);

    await expect(core.pinned.undoUnpin(guide)).rejects.toThrow(/undo/i);
    expect(browser.children(reading)).toHaveLength(3);
  });

  it("offers no undo for a bookmark that had no bound tab", async () => {
    const { browser, core, first, sidebar } = await withBoundEntry();

    browser.removeTree(first);
    await settled();

    expect(reportsTo(sidebar)).toEqual([]);
    await expect(core.pinned.undoUnpin(first)).rejects.toThrow(/undo/i);
  });

  it("leaves an undoUnpin message without an entry id unanswered", () => {
    const adapter = new FakeAdapter();
    void startCore(adapter);

    expect(adapter.send({ type: "undoUnpin" })).toBeUndefined();
  });
});
