import { describe, expect, it } from "vitest";
import { STORAGE_KEY } from "../../src/core/spaces/stored";
import { FakeAdapter, OTHER_BOOKMARKS } from "./fake-browser";
import { started } from "./started";

/** Starts a second core on the same browser, as after a restart of Firefox. */
const restart = (adapter: FakeAdapter) => started(new FakeAdapter(adapter.browser));

describe("after a restart", () => {
  it("the core rebuilds its Spaces and the active Space from storage.local", async () => {
    const { adapter, spaces } = await started();
    await spaces.create({ name: "Work", color: "blue" });
    const home = await spaces.create({ name: "Home", color: "green" });
    await spaces.switchTo(home.id);
    const before = spaces.list();

    const after = await restart(adapter);

    expect(after.spaces.list()).toEqual(before);
    expect(after.spaces.active()).toEqual(home);
    expect(adapter.browser.containers.size).toBe(2);
  });

  it("matches containers and folders by their stored ids, not by name", async () => {
    const { adapter, spaces, rootId } = await started();
    const work = await spaces.create({ name: "Work", color: "blue" });
    adapter.browser.nodes.get(work.folderId)!.title = "Renamed by the user";
    adapter.browser.add(rootId, "Work");

    const after = await restart(adapter);

    expect(after.spaces.list()[0]).toMatchObject({ folderId: work.folderId, containerId: work.containerId });
  });

  it("repairs a Space whose container the user removed, with a new container of its name and colour", async () => {
    const { adapter, spaces } = await started();
    const work = await spaces.create({ name: "Work", color: "blue" });
    adapter.browser.containers.delete(work.containerId);

    const after = await restart(adapter);

    const [repaired] = after.spaces.list();
    expect(repaired?.containerId).not.toBe(work.containerId);
    expect(adapter.browser.containers.get(repaired!.containerId)).toEqual({ name: "Work", color: "blue", icon: "circle" });
    expect(adapter.browser.storage.get(STORAGE_KEY)).toMatchObject({
      spaces: [{ id: work.id, containerId: repaired!.containerId }],
    });
  });

  it("repairs a Space whose folder the user removed, with a new empty folder under the root folder", async () => {
    const { adapter, spaces, rootId } = await started();
    const work = await spaces.create({ name: "Work", color: "blue" });
    const home = await spaces.create({ name: "Home", color: "green" });
    const kept = adapter.browser.add(home.folderId, "Docs", "https://example.com/");
    adapter.browser.removeTree(work.folderId);
    const before = structuredClone([...adapter.browser.nodes.values()]);

    const after = await restart(adapter);

    const repaired = after.spaces.list()[0]!;
    expect(repaired.folderId).not.toBe(work.folderId);
    expect(adapter.browser.nodes.get(repaired.folderId)).toMatchObject({ parentId: rootId, title: "Work" });
    for (const node of before) expect(adapter.browser.nodes.get(node.id)).toEqual(node);
    expect(adapter.browser.nodes.has(kept)).toBe(true);
  });

  it("repairs the root folder and the Space folders inside it when the user removed the root", async () => {
    const { adapter, spaces, rootId } = await started();
    const work = await spaces.create({ name: "Work", color: "blue" });
    const outside = adapter.browser.add(OTHER_BOOKMARKS, "Elsewhere", "https://example.org/");
    adapter.browser.removeTree(rootId);

    const after = await restart(adapter);

    expect(after.rootId).not.toBe(rootId);
    expect(adapter.browser.nodes.get(after.rootId)).toMatchObject({ title: "Spaces", parentId: OTHER_BOOKMARKS });
    const repaired = after.spaces.list()[0]!;
    expect(repaired.id).toBe(work.id);
    expect(adapter.browser.nodes.get(repaired.folderId)).toMatchObject({ parentId: after.rootId, title: "Work" });
    expect(adapter.browser.nodes.has(outside)).toBe(true);
  });

  it("starts with no Spaces when storage.local holds nothing it can read, and deletes no bookmark", async () => {
    const adapter = new FakeAdapter();
    adapter.browser.storage.set(STORAGE_KEY, { version: 99, spaces: "garbled" });
    const folder = adapter.browser.add(OTHER_BOOKMARKS, "Spaces");
    const bookmark = adapter.browser.add(folder, "Docs", "https://example.com/");

    const { spaces } = await started(adapter);

    expect(spaces.list()).toEqual([]);
    expect(adapter.browser.nodes.has(bookmark)).toBe(true);
  });
});
