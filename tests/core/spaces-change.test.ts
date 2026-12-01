import { describe, expect, it } from "vitest";
import { STORAGE_KEY } from "../../src/core/spaces/stored";
import { started } from "./started";

describe("renaming a Space", () => {
  it("renames the Space, its container and its folder together", async () => {
    const { adapter, spaces } = await started();
    const work = await spaces.create({ name: "Work", color: "blue" });

    await spaces.rename(work.id, "Office");

    expect(spaces.list()[0]).toMatchObject({ name: "Office" });
    expect(adapter.browser.containers.get(work.containerId)).toEqual({ name: "Office", color: "blue", icon: "circle" });
    expect(adapter.browser.nodes.get(work.folderId)?.title).toBe("Office");
    expect(adapter.browser.storage.get(STORAGE_KEY)).toMatchObject({
      spaces: [{ id: work.id, name: "Office" }],
    });
  });
});

describe("recolouring a Space", () => {
  it("recolours the Space and its container, and keeps the folder's name", async () => {
    const { adapter, spaces } = await started();
    const work = await spaces.create({ name: "Work", color: "blue" });

    await spaces.recolor(work.id, "red");

    expect(spaces.list()[0]).toMatchObject({ color: "red" });
    expect(adapter.browser.containers.get(work.containerId)).toEqual({ name: "Work", color: "red", icon: "circle" });
    expect(adapter.browser.nodes.get(work.folderId)?.title).toBe("Work");
    expect(adapter.browser.storage.get(STORAGE_KEY)).toMatchObject({
      spaces: [{ id: work.id, color: "red" }],
    });
  });
});

describe("reordering the Spaces", () => {
  it("changes only the stored order", async () => {
    const { adapter, spaces, rootId } = await started();
    const work = await spaces.create({ name: "Work", color: "blue" });
    const home = await spaces.create({ name: "Home", color: "green" });
    const club = await spaces.create({ name: "Club", color: "pink" });
    const containers = structuredClone([...adapter.browser.containers.entries()]);
    const folders = structuredClone(adapter.browser.children(rootId));

    await spaces.reorder([club.id, work.id, home.id]);

    expect(spaces.list().map((s) => s.name)).toEqual(["Club", "Work", "Home"]);
    expect([...adapter.browser.containers.entries()]).toEqual(containers);
    expect(adapter.browser.children(rootId)).toEqual(folders);
    const stored = adapter.browser.storage.get(STORAGE_KEY) as { spaces: { id: string; order: number }[] };
    expect(stored.spaces.map((s) => [s.id, s.order])).toEqual(
      expect.arrayContaining([[club.id, 0], [work.id, 1], [home.id, 2]]),
    );
  });

  it("refuses an order that does not name every Space exactly once", async () => {
    const { spaces } = await started();
    const work = await spaces.create({ name: "Work", color: "blue" });
    const home = await spaces.create({ name: "Home", color: "green" });

    await expect(spaces.reorder([home.id])).rejects.toThrow();
    await expect(spaces.reorder([home.id, home.id])).rejects.toThrow();
    await expect(spaces.reorder([home.id, work.id, "other"])).rejects.toThrow();
    expect(spaces.list().map((s) => s.name)).toEqual(["Work", "Home"]);
  });
});

describe("changing a Space that does not exist", () => {
  it("is refused and changes nothing", async () => {
    const { adapter, spaces } = await started();
    await spaces.create({ name: "Work", color: "blue" });
    const before = structuredClone(adapter.browser.storage.get(STORAGE_KEY));

    await expect(spaces.rename("missing", "X")).rejects.toThrow(/missing/);
    await expect(spaces.recolor("missing", "red")).rejects.toThrow(/missing/);
    expect(adapter.browser.storage.get(STORAGE_KEY)).toEqual(before);
  });
});

describe("replacing the Spaces' layout", () => {
  it("stores the given Spaces in their order and makes the given one active", async () => {
    const { adapter, spaces } = await started();
    const work = await spaces.create({ name: "Work", color: "blue" });
    const home = await spaces.create({ name: "Home", color: "red" });

    await spaces.replaceLayout([{ ...home, order: 0 }, { ...work, order: 1 }], home.id);

    expect(spaces.list().map((s) => s.name)).toEqual(["Home", "Work"]);
    expect(spaces.active()?.id).toBe(home.id);
    expect(adapter.browser.storage.get(STORAGE_KEY)).toMatchObject({ activeSpaceId: home.id });
  });
});
