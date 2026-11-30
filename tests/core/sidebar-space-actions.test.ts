import { describe, expect, it } from "vitest";
import { startCore } from "../../src/core/core";
import { FakeAdapter } from "./fake-browser";

const settled = () => new Promise((done) => setTimeout(done, 0));

/** A core with two Spaces: Personal (active, blue) and Work (green). */
async function started() {
  const adapter = new FakeAdapter();
  const core = await startCore(adapter);
  const personal = core.spaces.active()!;
  const work = await core.spaces.create({ name: "Work", color: "green" });
  return { adapter, browser: adapter.browser, core, personal, work };
}

// ARC-49, frames 4 and 10 to 12: the sidebar creates, edits and deletes
// Spaces with the requests newSpace, editSpace, deleteSpace and spacePinnedCount.
describe("Spaces from the sidebar", () => {
  it("creates a Space with its container and folder, switches to it and answers its id", async () => {
    const { adapter, browser, core } = await started();

    const id = await adapter.send({ type: "newSpace", name: "Family", color: "turquoise" });

    const family = core.spaces.active()!;
    expect(family).toMatchObject({ id, name: "Family", color: "turquoise" });
    expect(browser.containers.get(family.containerId)).toMatchObject({ name: "Family", color: "turquoise" });
    expect(browser.nodes.get(family.folderId)?.title).toBe("Family");
  });

  it("renames a Space, and its container and folder follow", async () => {
    const { adapter, browser, core, work } = await started();

    await adapter.send({ type: "editSpace", spaceId: work.id, name: "Office", color: "green" });

    expect(core.spaces.list().find((s) => s.id === work.id)?.name).toBe("Office");
    expect(browser.containers.get(work.containerId)?.name).toBe("Office");
    expect(browser.nodes.get(work.folderId)?.title).toBe("Office");
  });

  it("recolours a Space, and its container's colour follows", async () => {
    const { adapter, browser, core, work } = await started();

    await adapter.send({ type: "editSpace", spaceId: work.id, name: "Work", color: "purple" });

    expect(core.spaces.list().find((s) => s.id === work.id)?.color).toBe("purple");
    expect(browser.containers.get(work.containerId)?.color).toBe("purple");
  });

  it("answers how many pinned tabs a Space holds, counting those in its folders", async () => {
    const { adapter, browser, work } = await started();
    browser.add(work.folderId, "Mail", "https://mail.example/");
    const reading = browser.add(work.folderId, "Reading");
    browser.add(reading, "Docs", "https://docs.example/");
    browser.add(reading, "Empty");

    expect(await adapter.send({ type: "spacePinnedCount", spaceId: work.id })).toBe(2);
  });

  it("deletes a Space with confirmed: its tabs close, its container and its folder go", async () => {
    const { adapter, browser, core, personal, work } = await started();
    const docs = browser.add(work.folderId, "Docs", "https://docs.example/");
    await core.spaces.switchTo(work.id);
    await core.pinned.open(docs);
    browser.tabs.add("https://news.example/", work.containerId);
    const personalTab = browser.tabs.add("https://home.example/", personal.containerId);
    await settled();

    await adapter.send({ type: "deleteSpace", spaceId: work.id, confirmed: true });
    await settled();

    expect(core.spaces.list().map((s) => s.id)).toEqual([personal.id]);
    expect(browser.containers.has(work.containerId)).toBe(false);
    expect(browser.nodes.has(work.folderId)).toBe(false);
    expect(browser.nodes.has(docs)).toBe(false);
    const left = [...browser.tabList.open.values()];
    expect(left.filter((tab) => tab.containerId === work.containerId)).toEqual([]);
    expect(left.map((tab) => tab.id)).toContain(personalTab.id);
  });

  it("leaves no tab of the deleted Space in the default container", async () => {
    const { adapter, browser, core, work } = await started();
    await core.spaces.switchTo(work.id);
    browser.tabs.add("https://news.example/", work.containerId);
    await settled();

    await adapter.send({ type: "deleteSpace", spaceId: work.id, confirmed: true });
    await settled();

    const left = [...browser.tabList.open.values()];
    expect(left.filter((tab) => tab.containerId === undefined)).toEqual([]);
    expect(left.some((tab) => tab.url === "https://news.example/")).toBe(false);
  });

  it("moves to another Space when the active one is deleted", async () => {
    const { adapter, core, personal, work } = await started();
    await core.spaces.switchTo(work.id);

    await adapter.send({ type: "deleteSpace", spaceId: work.id, confirmed: true });

    expect(core.spaces.active()?.id).toBe(personal.id);
  });

  it("keeps the active Space when another Space is deleted", async () => {
    const { adapter, core, personal, work } = await started();

    await adapter.send({ type: "deleteSpace", spaceId: work.id, confirmed: true });

    expect(core.spaces.active()?.id).toBe(personal.id);
  });

  it("refuses to delete a Space without confirmed, and keeps it whole", async () => {
    const { adapter, browser, work } = await started();
    const docs = browser.add(work.folderId, "Docs", "https://docs.example/");

    await expect(adapter.send({ type: "deleteSpace", spaceId: work.id })).rejects.toThrow(/confirm/i);
    await expect(adapter.send({ type: "deleteSpace", spaceId: work.id, confirmed: false })).rejects.toThrow(/confirm/i);

    expect(browser.containers.has(work.containerId)).toBe(true);
    expect(browser.nodes.get(docs)?.parentId).toBe(work.folderId);
  });

  it("refuses to delete the last Space", async () => {
    const { adapter, browser, core, personal, work } = await started();
    await adapter.send({ type: "deleteSpace", spaceId: work.id, confirmed: true });

    await expect(adapter.send({ type: "deleteSpace", spaceId: personal.id, confirmed: true })).rejects.toThrow(/last/i);

    expect(core.spaces.list().map((s) => s.id)).toEqual([personal.id]);
    expect(browser.containers.has(personal.containerId)).toBe(true);
  });

  it("sends the sidebar the new state after each change", async () => {
    const { adapter, work } = await started();
    const sidebar = adapter.connectSidebar();
    await settled();
    sidebar.posted.length = 0;

    await adapter.send({ type: "editSpace", spaceId: work.id, name: "Office", color: "green" });
    await settled();

    expect(JSON.stringify(sidebar.posted)).toContain("Office");
  });

  it("leaves a Space request with missing fields, an empty name or an unknown colour unanswered", () => {
    const adapter = new FakeAdapter();
    void startCore(adapter);

    for (const message of [
      { type: "newSpace", color: "blue" },
      { type: "newSpace", name: "  ", color: "blue" },
      { type: "newSpace", name: "Family", color: "black" },
      { type: "newSpace", name: "Family" },
      { type: "editSpace", name: "Office", color: "blue" },
      { type: "editSpace", spaceId: "x", name: "", color: "blue" },
      { type: "editSpace", spaceId: "x", name: "Office", color: "toolbar" },
      { type: "deleteSpace" },
      { type: "deleteSpace", spaceId: "x", confirmed: "yes" },
      { type: "spacePinnedCount" },
    ]) {
      expect(adapter.send(message), JSON.stringify(message)).toBeUndefined();
    }
  });
});
