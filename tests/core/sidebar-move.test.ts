import { describe, expect, it } from "vitest";
import { startCore } from "../../src/core/core";
import { FakeAdapter, OTHER_BOOKMARKS } from "./fake-browser";

async function started() {
  const adapter = new FakeAdapter();
  const core = await startCore(adapter);
  const space = core.spaces.active()!;
  const other = await core.spaces.create({ name: "Work", color: "green" });
  return { adapter, browser: adapter.browser, core, space, other };
}

const titles = (browser: { children(id: string): { title: string }[] }, id: string) =>
  browser.children(id).map((n) => n.title);

// ARC-45: the sidebar sends a drag and drop as a movePinned request; the core
// moves the bookmark inside the active Space's folder.
describe("moving a pinned entry or folder from the sidebar", () => {
  it("moves an entry into a folder, and its bound tab stays bound and is not reloaded", async () => {
    const { adapter, browser, core, space } = await started();
    const projects = browser.add(space.folderId, "Projects");
    const docs = browser.add(space.folderId, "Docs", "https://docs.example/");
    await core.pinned.open(docs);
    const [tab] = [...browser.tabs.open.values()];
    const reloaded = [...browser.tabList.reloaded];

    await adapter.send({ type: "movePinned", id: docs, parentId: projects, index: 0 });

    expect(titles(browser, projects)).toEqual(["Docs"]);
    expect(await core.pinned.tree()).toMatchObject({
      children: [{ id: projects, children: [{ id: docs, open: true, tabId: tab!.id }] }],
    });
    expect(browser.tabs.open.get(tab!.id)?.url).toBe("https://docs.example/");
    expect(browser.tabList.reloaded).toEqual(reloaded);
  });

  it("reorders entries and folders inside a folder", async () => {
    const { adapter, browser, space } = await started();
    browser.add(space.folderId, "A", "https://a.example/");
    const projects = browser.add(space.folderId, "Projects");
    const c = browser.add(space.folderId, "C", "https://c.example/");

    await adapter.send({ type: "movePinned", id: c, parentId: space.folderId, index: 0 });
    await adapter.send({ type: "movePinned", id: projects, parentId: space.folderId, index: 0 });

    expect(titles(browser, space.folderId)).toEqual(["Projects", "C", "A"]);
  });

  it("refuses a move out of the active Space's folder, or of a folder into itself", async () => {
    const { adapter, browser, space, other } = await started();
    const projects = browser.add(space.folderId, "Projects");
    const archive = browser.add(projects, "Archive");
    const docs = browser.add(space.folderId, "Docs", "https://docs.example/");

    await expect(adapter.send({ type: "movePinned", id: docs, parentId: other.folderId, index: 0 })).rejects.toThrow();
    await expect(adapter.send({ type: "movePinned", id: docs, parentId: OTHER_BOOKMARKS, index: 0 })).rejects.toThrow();
    await expect(adapter.send({ type: "movePinned", id: projects, parentId: archive, index: 0 })).rejects.toThrow();

    expect(titles(browser, space.folderId)).toEqual(["Projects", "Docs"]);
    expect(titles(browser, projects)).toEqual(["Archive"]);
  });

  it("leaves a move with missing fields unanswered", () => {
    const adapter = new FakeAdapter();
    void startCore(adapter);

    for (const message of [
      { type: "movePinned", parentId: "p", index: 0 },
      { type: "movePinned", id: "x", index: 0 },
      { type: "movePinned", id: "x", parentId: "p" },
      { type: "movePinned", id: "x", parentId: "p", index: "0" },
      { type: "movePinned", id: "x", parentId: "p", index: -1 },
    ]) {
      expect(adapter.send(message), JSON.stringify(message)).toBeUndefined();
    }
  });
});
