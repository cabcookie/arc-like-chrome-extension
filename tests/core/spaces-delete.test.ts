import { describe, expect, it } from "vitest";
import { STORAGE_KEY } from "../../src/core/spaces/stored";
import { started } from "./started";

async function withWorkAndHome() {
  const core = await started();
  const work = await core.spaces.create({ name: "Work", color: "blue" });
  const home = await core.spaces.create({ name: "Home", color: "green" });
  const bookmark = core.adapter.browser.add(work.folderId, "Docs", "https://example.com/");
  return { ...core, work, home, bookmark };
}

describe("deleting a Space", () => {
  it("removes its container and forgets the Space", async () => {
    const { adapter, spaces, work, home } = await withWorkAndHome();

    await spaces.delete(work.id);

    expect(adapter.browser.containers.has(work.containerId)).toBe(false);
    expect(adapter.browser.containers.has(home.containerId)).toBe(true);
    expect(spaces.list().map((s) => s.id)).toEqual([home.id]);
    expect(adapter.browser.storage.get(STORAGE_KEY)).toMatchObject({ spaces: [{ id: home.id }] });
  });

  it("keeps its bookmark folder and every bookmark in it unless told otherwise", async () => {
    const { adapter, spaces, work, bookmark } = await withWorkAndHome();

    await spaces.delete(work.id);

    expect(adapter.browser.nodes.get(work.folderId)?.title).toBe("Work");
    expect(adapter.browser.nodes.get(bookmark)?.parentId).toBe(work.folderId);
  });

  it("keeps its bookmark folder when told explicitly not to delete it", async () => {
    const { adapter, spaces, work, bookmark } = await withWorkAndHome();

    await spaces.delete(work.id, { deleteFolder: false });

    expect(adapter.browser.nodes.has(work.folderId)).toBe(true);
    expect(adapter.browser.nodes.has(bookmark)).toBe(true);
  });

  it("deletes its bookmark folder only when the call says so explicitly", async () => {
    const { adapter, spaces, work, home, bookmark } = await withWorkAndHome();

    await spaces.delete(work.id, { deleteFolder: true });

    expect(adapter.browser.nodes.has(work.folderId)).toBe(false);
    expect(adapter.browser.nodes.has(bookmark)).toBe(false);
    expect(adapter.browser.nodes.has(home.folderId)).toBe(true);
  });

  it("succeeds when the user already removed its container outside the extension", async () => {
    const { adapter, spaces, work } = await withWorkAndHome();
    adapter.browser.containers.delete(work.containerId);

    await spaces.delete(work.id);

    expect(spaces.list().map((s) => s.name)).toEqual(["Home"]);
  });

  it("makes the first remaining Space active when the active one is deleted", async () => {
    const { spaces, work, home } = await withWorkAndHome();

    await spaces.delete(work.id);

    expect(spaces.active()?.id).toBe(home.id);
  });

  it("leaves no active Space when the last one is deleted", async () => {
    const { adapter, spaces, work, home } = await withWorkAndHome();

    await spaces.delete(work.id);
    await spaces.delete(home.id);

    expect(spaces.active()).toBeUndefined();
    expect(adapter.browser.storage.get(STORAGE_KEY)).toMatchObject({ activeSpaceId: undefined });
  });

  it("is refused for a Space that does not exist", async () => {
    const { spaces } = await withWorkAndHome();

    await expect(spaces.delete("missing")).rejects.toThrow(/missing/);
    expect(spaces.list()).toHaveLength(2);
  });
});
