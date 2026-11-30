import { describe, expect, it } from "vitest";
import { startCore } from "../../src/core/core";
import { FakeAdapter } from "./fake-browser";

const settled = () => new Promise((done) => setTimeout(done, 0));

async function started() {
  const adapter = new FakeAdapter();
  const core = await startCore(adapter);
  const space = core.spaces.active()!;
  const other = await core.spaces.create({ name: "Work", color: "green" });
  return { adapter, browser: adapter.browser, core, space, other };
}

// ARC-48: the sidebar creates, renames and deletes folders of the active
// Space with the requests createFolder, renameFolder and deleteFolder.
describe("folders from the sidebar", () => {
  it("creates a folder at the top of the Space or inside a folder, and answers its id", async () => {
    const { adapter, browser, space } = await started();
    const projects = browser.add(space.folderId, "Projects");

    const top = await adapter.send({ type: "createFolder", parentId: space.folderId, title: "Reading" });
    const inside = await adapter.send({ type: "createFolder", parentId: projects, title: "Archive" });

    expect(browser.nodes.get(top as string)).toMatchObject({ parentId: space.folderId, title: "Reading", url: undefined });
    expect(browser.nodes.get(inside as string)).toMatchObject({ parentId: projects, title: "Archive", url: undefined });
  });

  it("renames a folder", async () => {
    const { adapter, browser, space } = await started();
    const projects = browser.add(space.folderId, "Projects");

    await adapter.send({ type: "renameFolder", id: projects, title: "Clients" });

    expect(browser.nodes.get(projects)?.title).toBe("Clients");
  });

  it("deletes an empty folder without confirmed", async () => {
    const { adapter, browser, space } = await started();
    const projects = browser.add(space.folderId, "Projects");

    await adapter.send({ type: "deleteFolder", id: projects });

    expect(browser.nodes.has(projects)).toBe(false);
  });

  it("refuses to delete a folder that holds entries without confirmed, and keeps every bookmark", async () => {
    const { adapter, browser, space } = await started();
    const projects = browser.add(space.folderId, "Projects");
    const archive = browser.add(projects, "Archive");
    const docs = browser.add(archive, "Docs", "https://docs.example/");

    await expect(adapter.send({ type: "deleteFolder", id: projects })).rejects.toThrow(/confirm/i);
    await expect(adapter.send({ type: "deleteFolder", id: projects, confirmed: false })).rejects.toThrow(/confirm/i);

    expect(browser.nodes.get(docs)?.parentId).toBe(archive);
  });

  it("deletes a folder that holds entries with confirmed, and their open tabs stay open as temporary tabs", async () => {
    const { adapter, browser, core, space } = await started();
    const projects = browser.add(space.folderId, "Projects");
    const docs = browser.add(projects, "Docs", "https://docs.example/");
    await core.pinned.open(docs);
    const [tab] = [...browser.tabs.open.values()];

    await adapter.send({ type: "deleteFolder", id: projects, confirmed: true });
    await settled();

    expect(browser.nodes.has(projects)).toBe(false);
    expect(browser.nodes.has(docs)).toBe(false);
    expect(browser.tabs.open.has(tab!.id)).toBe(true);
    expect(core.pinned.isBoundTab(tab!.id)).toBe(false);
    expect(core.temporaryTabs.list().map((t) => t.id)).toContain(tab!.id);
  });

  it("refuses folders outside the active Space's folder, and the Space's folder itself", async () => {
    const { adapter, browser, space, other } = await started();
    const elsewhere = browser.add(other.folderId, "Recipes");

    await expect(adapter.send({ type: "createFolder", parentId: other.folderId, title: "New" })).rejects.toThrow();
    await expect(adapter.send({ type: "renameFolder", id: elsewhere, title: "Renamed" })).rejects.toThrow();
    await expect(adapter.send({ type: "renameFolder", id: space.folderId, title: "Renamed" })).rejects.toThrow();
    await expect(adapter.send({ type: "deleteFolder", id: elsewhere, confirmed: true })).rejects.toThrow();
    await expect(adapter.send({ type: "deleteFolder", id: space.folderId, confirmed: true })).rejects.toThrow();

    expect(browser.nodes.get(elsewhere)?.title).toBe("Recipes");
    expect(browser.children(other.folderId).map((n) => n.title)).toEqual(["Recipes"]);
  });

  it("leaves a folder request with missing fields or an empty name unanswered", () => {
    const adapter = new FakeAdapter();
    void startCore(adapter);

    for (const message of [
      { type: "createFolder", title: "New" },
      { type: "createFolder", parentId: "p" },
      { type: "createFolder", parentId: "p", title: "  " },
      { type: "renameFolder", title: "New" },
      { type: "renameFolder", id: "x" },
      { type: "renameFolder", id: "x", title: "" },
      { type: "deleteFolder" },
      { type: "deleteFolder", id: "x", confirmed: "yes" },
    ]) {
      expect(adapter.send(message), JSON.stringify(message)).toBeUndefined();
    }
  });
});
