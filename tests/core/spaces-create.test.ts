import { describe, expect, it } from "vitest";
import { SPACE_CONTAINER_ICON } from "../../src/core/spaces/spaces";
import { STORAGE_KEY } from "../../src/core/spaces/stored";
import { started } from "./started";

describe("creating a Space", () => {
  it("creates one container with the Space's name and colour", async () => {
    const { adapter, spaces } = await started();

    const space = await spaces.create({ name: "Work", color: "blue" });

    expect([...adapter.browser.containers.entries()]).toEqual([
      [space.containerId, { name: "Work", color: "blue", icon: "circle" }],
    ]);
  });

  it("gives every Space's container the one icon the core names, the circle", async () => {
    const { adapter, spaces } = await started();

    const space = await spaces.create({ name: "Work", color: "blue" });

    expect(SPACE_CONTAINER_ICON).toBe("circle");
    expect(adapter.browser.containers.get(space.containerId)?.icon).toBe(SPACE_CONTAINER_ICON);
  });

  it("creates one folder with the Space's name under the root folder", async () => {
    const { adapter, spaces, rootId } = await started();

    const space = await spaces.create({ name: "Work", color: "blue" });

    expect(adapter.browser.children(rootId)).toEqual([
      { id: space.folderId, parentId: rootId, title: "Work", url: undefined },
    ]);
  });

  it("stores the Space with id, name, colour, order, container id and folder id", async () => {
    const { adapter, spaces } = await started();

    const space = await spaces.create({ name: "Work", color: "blue" });

    expect(space).toEqual({
      id: expect.any(String),
      name: "Work",
      color: "blue",
      order: 0,
      containerId: expect.any(String),
      folderId: expect.any(String),
    });
    expect(adapter.browser.storage.get(STORAGE_KEY)).toMatchObject({ spaces: [space] });
  });

  it("puts each new Space after the others", async () => {
    const { spaces } = await started();

    const work = await spaces.create({ name: "Work", color: "blue" });
    const home = await spaces.create({ name: "Home", color: "green" });

    expect(home.order).toBeGreaterThan(work.order);
    expect(home.id).not.toBe(work.id);
    expect(spaces.list().map((s) => s.name)).toEqual(["Work", "Home"]);
  });

  it("makes the first Space the active one, and leaves the active one after that", async () => {
    const { spaces } = await started();

    const work = await spaces.create({ name: "Work", color: "blue" });
    await spaces.create({ name: "Home", color: "green" });

    expect(spaces.active()).toEqual(work);
  });
});

describe("the active Space", () => {
  it("is switched by a core action and kept in storage.local", async () => {
    const { adapter, spaces } = await started();
    await spaces.create({ name: "Work", color: "blue" });
    const home = await spaces.create({ name: "Home", color: "green" });

    await spaces.switchTo(home.id);

    expect(spaces.active()).toEqual(home);
    expect(adapter.browser.storage.get(STORAGE_KEY)).toMatchObject({ activeSpaceId: home.id });
  });

  it("cannot be switched to a Space that does not exist", async () => {
    const { spaces } = await started();
    const work = await spaces.create({ name: "Work", color: "blue" });

    await expect(spaces.switchTo("no-such-space")).rejects.toThrow(/no-such-space/);
    expect(spaces.active()).toEqual(work);
  });
});
