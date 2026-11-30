import { describe, expect, it } from "vitest";
import { startCore } from "../../src/core/core";
import { FakeAdapter, reportsTo } from "./fake-browser";

const settled = () => new Promise((done) => setTimeout(done, 0));

/** A started core with an entry of the active Space open as its bound tab. */
async function withBoundEntry() {
  const adapter = new FakeAdapter();
  const { browser } = adapter;
  const core = await startCore(adapter);
  const space = core.spaces.active()!;
  const guide = browser.add(space.folderId, "Guide", "https://docs.example/guide");
  await core.pinned.open(guide);
  const [tabId] = browser.tabs.open.keys();
  await settled();
  return { adapter, browser, core, guide, tabId: tabId! };
}

// ARC-46: the core's reports (a pin, an unpin, a copied link) reach the
// sidebar over the same port as its state.
describe("the core's reports to the sidebar", () => {
  it("reach every connected panel over the sidebar port, next to the state", async () => {
    const { adapter, browser, guide, tabId } = await withBoundEntry();
    const one = adapter.connectSidebar();
    const two = adapter.connectSidebar();
    await settled();

    browser.removeTree(guide);

    const unpinned = { type: "unpinned", entryId: guide, tabId, title: "Guide", undoUntil: expect.any(Number) };
    await expect.poll(() => reportsTo(one)).toEqual([unpinned]);
    expect(reportsTo(two)).toEqual([unpinned]);
    expect(one.posted.some((message) => (message as { type: string }).type === "sidebarState")).toBe(true);
  });

  it("do not reach a panel that closed", async () => {
    const { adapter, browser, guide } = await withBoundEntry();
    const closed = adapter.connectSidebar();
    const open = adapter.connectSidebar();
    await settled();
    closed.disconnect();

    browser.removeTree(guide);

    await expect.poll(() => reportsTo(open)).toHaveLength(1);
    expect(reportsTo(closed)).toEqual([]);
  });

  it("do not reach a panel that opens after them", async () => {
    const { adapter, browser, guide } = await withBoundEntry();
    const before = adapter.connectSidebar();
    browser.removeTree(guide);
    await expect.poll(() => reportsTo(before)).toHaveLength(1);

    const after = adapter.connectSidebar();
    await settled();

    expect(reportsTo(after)).toEqual([]);
  });

  it("carry a copied link", async () => {
    const adapter = new FakeAdapter();
    await startCore(adapter);
    const sidebar = adapter.connectSidebar();
    adapter.browser.focusedTab = { url: "https://example.com/", private: false };

    await adapter.browser.pressCommand("copy-url");

    expect(reportsTo(sidebar)).toEqual([{ type: "linkCopied", url: "https://example.com/" }]);
  });
});
