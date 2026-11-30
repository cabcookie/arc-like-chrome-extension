import { describe, expect, it } from "vitest";
import { startCore } from "../../src/core/core";
import { FakeAdapter, type FakeSidebar } from "./fake-browser";

const settled = () => new Promise((done) => setTimeout(done, 0));

interface Posted {
  type: string;
  state: {
    activeSpaceId: string;
    pinned: { children: { id: string }[] };
    temporary: { id: number }[];
    collapsed: string[];
  };
}

const last = (sidebar: FakeSidebar) => sidebar.posted.at(-1) as Posted;

async function connected() {
  const adapter = new FakeAdapter();
  const core = await startCore(adapter);
  const space = core.spaces.active()!;
  const sidebar = adapter.connectSidebar();
  await settled();
  return { adapter, browser: adapter.browser, core, space, sidebar };
}

// ARC-33: the sidebar updates without polling. A panel connects to the core,
// which sends it the whole state at once and again after every change.
describe("the sidebar's updates", () => {
  it("sends the state to a panel as soon as it connects", async () => {
    const { sidebar, space } = await connected();

    expect(sidebar.posted).toHaveLength(1);
    expect(last(sidebar)).toMatchObject({ type: "sidebarState", state: { activeSpaceId: space.id } });
  });

  it("sends the state again after a bookmark in the Space changes", async () => {
    const { browser, sidebar, space } = await connected();

    const docs = browser.add(space.folderId, "Docs", "https://docs.example/");
    await settled();

    expect(last(sidebar).state.pinned.children).toEqual([expect.objectContaining({ id: docs })]);
  });

  it("sends the state again after a tab opens, and once for a burst of changes", async () => {
    const { browser, sidebar, space } = await connected();

    const tabs = Array.from({ length: 5 }, (_, i) =>
      browser.tabList.add(`https://example.com/${i}`, space.containerId),
    );
    await settled();
    await settled();

    expect(sidebar.posted).toHaveLength(2);
    expect(last(sidebar).state.temporary.map((tab) => tab.id)).toEqual(tabs.map((tab) => tab.id).reverse());
  });

  it("sends the state again after the sidebar switched Space or collapsed a folder", async () => {
    const { adapter, browser, core, sidebar, space } = await connected();
    const work = await core.spaces.create({ name: "Work", color: "green" });
    const folder = browser.add(space.folderId, "Projects");
    await settled();

    await adapter.send({ type: "setFolderOpen", folderId: folder, open: false });
    await settled();
    expect(last(sidebar).state.collapsed).toEqual([folder]);

    await adapter.send({ type: "switchSpace", spaceId: work.id });
    await settled();
    expect(last(sidebar).state.activeSpaceId).toBe(work.id);
  });

  it("sends the state again after a Space key switched Space", async () => {
    const { browser, core, sidebar } = await connected();
    const work = await core.spaces.create({ name: "Work", color: "green" });
    await settled();

    await browser.pressCommand("switch-space-2");
    await settled();

    expect(last(sidebar).state.activeSpaceId).toBe(work.id);
  });

  it("sends the state again after an entry's tab opens and closes", async () => {
    const { adapter, browser, sidebar, space } = await connected();
    const docs = browser.add(space.folderId, "Docs", "https://docs.example/");

    await adapter.send({ type: "openEntry", entryId: docs });
    await settled();
    expect(last(sidebar).state.pinned.children).toEqual([expect.objectContaining({ open: true })]);

    await adapter.send({ type: "closeEntryTab", entryId: docs });
    await settled();
    expect(last(sidebar).state.pinned.children).toEqual([expect.objectContaining({ open: false })]);
  });

  it("sends nothing to a panel that closed", async () => {
    const { browser, sidebar, space } = await connected();
    sidebar.disconnect();

    browser.tabList.add("https://example.com/", space.containerId);
    await settled();

    expect(sidebar.posted).toHaveLength(1);
  });
});
