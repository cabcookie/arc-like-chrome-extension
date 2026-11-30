import { describe, expect, it } from "vitest";
import { startCore } from "../../src/core/core";
import { FakeAdapter } from "./fake-browser";

async function withTemporaryTab() {
  const adapter = new FakeAdapter();
  const core = await startCore(adapter);
  const space = core.spaces.active()!;
  const { browser } = adapter;
  const tab = browser.tabs.add("https://docs.example/guide", space.containerId);
  return { adapter, browser, core, space, tab };
}

// ARC-73: the sidebar pins a temporary tab, dragged up or with Pin tab, with
// the request pinTab; the tab leaves the temporary tabs for the pinned tabs.
describe("a temporary tab pinned from the sidebar", () => {
  it("is pinned at the end of the active Space and leaves the temporary tabs", async () => {
    const { adapter, browser, core, space, tab } = await withTemporaryTab();
    expect(core.temporaryTabs.list().map((t) => t.id)).toEqual([tab.id]);

    const { entryId } = (await adapter.send({ type: "pinTab", tabId: tab.id })) as { entryId: string };

    expect(browser.nodes.get(entryId)).toMatchObject({ parentId: space.folderId, url: "https://docs.example/guide" });
    expect(core.temporaryTabs.list()).toEqual([]);
  });

  it("is pinned at the place the drop names", async () => {
    const { adapter, browser, space, tab } = await withTemporaryTab();
    const first = browser.add(space.folderId, "First", "https://first.example/");
    const second = browser.add(space.folderId, "Second", "https://second.example/");

    const { entryId } = (await adapter.send({ type: "pinTab", tabId: tab.id, parentId: space.folderId, index: 1 })) as {
      entryId: string;
    };

    expect(browser.children(space.folderId).map((n) => n.id)).toEqual([first, entryId, second]);
  });

  it("is not pinned by a request of the wrong shape", async () => {
    const { adapter, browser, space, tab } = await withTemporaryTab();

    await adapter.send({ type: "pinTab", tabId: String(tab.id) });
    await adapter.send({ type: "pinTab", tabId: tab.id, parentId: space.folderId });
    await adapter.send({ type: "pinTab", tabId: tab.id, parentId: space.folderId, index: -1 });

    expect(browser.children(space.folderId)).toEqual([]);
  });
});
