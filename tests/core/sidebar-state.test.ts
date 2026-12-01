import { describe, expect, it } from "vitest";
import { startCore } from "../../src/core/core";
import { FakeAdapter } from "./fake-browser";

const settled = () => new Promise((done) => setTimeout(done, 0));

/** A started core with the first Space, "Personal", and a second one, "Work". */
async function twoSpaces() {
  const adapter = new FakeAdapter();
  const core = await startCore(adapter);
  const personal = core.spaces.active()!;
  const work = await core.spaces.create({ name: "Work", color: "green" });
  return { adapter, browser: adapter.browser, core, personal, work };
}

// ARC-33: the sidebar shows what the core sends; one message gives all of it.
describe("the sidebar's state", () => {
  it("holds the Spaces in their order, the active one, its pinned tree and its temporary tabs", async () => {
    const { adapter, browser, personal, work } = await twoSpaces();
    const docs = browser.add(personal.folderId, "Docs", "https://docs.example/");
    const tab = browser.tabList.add("https://example.com/", personal.containerId, "Example");
    browser.tabList.add("https://work.example/", work.containerId, "Work page");
    await settled();

    await expect(adapter.send({ type: "sidebarState" })).resolves.toEqual({
      spaces: [
        { id: personal.id, name: "Personal", color: "blue" },
        { id: work.id, name: "Work", color: "green" },
      ],
      activeSpaceId: personal.id,
      pinned: {
        kind: "folder",
        id: personal.folderId,
        title: "Personal",
        children: [expect.objectContaining({ kind: "entry", id: docs, open: false })],
      },
      collapsed: [],
      temporary: [{ id: tab.id, title: "Example", url: "https://example.com/", favIconUrl: undefined }],
      activeTabs: [],
      pairWindows: [],
    });
  });

  it("gives an open entry the id of its bound tab", async () => {
    const { adapter, browser, core, personal } = await twoSpaces();
    const docs = browser.add(personal.folderId, "Docs", "https://docs.example/");
    await core.pinned.open(docs);
    const [tabId] = browser.tabs.open.keys();

    await expect(adapter.send({ type: "sidebarState" })).resolves.toMatchObject({
      pinned: { children: [{ id: docs, open: true, tabId }] },
    });
  });

  it("gives an open entry its tab's favicon, once the tab has one", async () => {
    const { adapter, browser, core, personal } = await twoSpaces();
    const docs = browser.add(personal.folderId, "Docs", "https://docs.example/");
    await core.pinned.open(docs);
    const [tabId] = browser.tabs.open.keys();
    browser.tabList.update(tabId!, { favIconUrl: "data:image/png;base64,AAAA" });
    await settled();

    await expect(adapter.send({ type: "sidebarState" })).resolves.toMatchObject({
      pinned: { children: [{ id: docs, favIconUrl: "data:image/png;base64,AAAA" }] },
    });
  });

  it("switches to another Space when the sidebar asks, and shows that Space", async () => {
    const { adapter, browser, core, work } = await twoSpaces();
    const plan = browser.add(work.folderId, "Plan", "https://plan.example/");

    await adapter.send({ type: "switchSpace", spaceId: work.id });

    expect(core.spaces.active()?.id).toBe(work.id);
    await expect(adapter.send({ type: "sidebarState" })).resolves.toMatchObject({
      activeSpaceId: work.id,
      pinned: { id: work.folderId, children: [{ id: plan }] },
    });
  });

  it("leaves a switchSpace message without a Space id unanswered", async () => {
    const adapter = new FakeAdapter();
    void startCore(adapter);

    expect(adapter.send({ type: "switchSpace", spaceId: 7 })).toBeUndefined();
  });
});
