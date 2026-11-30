import { describe, expect, it } from "vitest";
import { startCore } from "../../src/core/core";
import { FakeAdapter } from "./fake-browser";

describe("the core's pinned entries", () => {
  it("registers its tab and bookmark listeners at once, before anything is read", () => {
    const adapter = new FakeAdapter();

    void startCore(adapter);

    expect(adapter.browser.tabs.removedListeners).toHaveLength(1);
    expect(adapter.browser.tabs.updatedListeners).toHaveLength(1);
    expect(adapter.browser.bookmarkListeners).toHaveLength(1);
  });

  it("answers the sidebar's request for the pinned tree, once the core has started", async () => {
    const adapter = new FakeAdapter();
    const started = startCore(adapter);
    const space = (await adapter.send({ type: "createSpace", name: "Work", color: "blue" })) as { folderId: string };
    const docs = adapter.browser.add(space.folderId, "Docs", "https://docs.example/");
    await started;

    await expect(adapter.send({ type: "pinnedTree" })).resolves.toMatchObject({
      id: space.folderId,
      children: [{ kind: "entry", id: docs, open: false }],
    });
  });

  it("answers null for the pinned tree while there is no Space", async () => {
    const adapter = new FakeAdapter();
    void startCore(adapter);

    await expect(adapter.send({ type: "pinnedTree" })).resolves.toBeNull();
  });

  it("opens an entry when the sidebar asks", async () => {
    const adapter = new FakeAdapter();
    const core = await startCore(adapter);
    const space = await core.spaces.create({ name: "Work", color: "blue" });
    const docs = adapter.browser.add(space.folderId, "Docs", "https://docs.example/");

    await adapter.send({ type: "openEntry", entryId: docs });

    expect([...adapter.browser.tabs.open.values()]).toEqual([
      expect.objectContaining({ url: "https://docs.example/", containerId: space.containerId }),
    ]);
    await expect(core.pinned.tree()).resolves.toMatchObject({ children: [{ open: true }] });
  });

  it("leaves an openEntry message without an entry id unanswered", () => {
    const adapter = new FakeAdapter();
    void startCore(adapter);

    expect(adapter.send({ type: "openEntry", entryId: 7 })).toBeUndefined();
  });

  it("takes a drifted entry's bound tab back to the entry's URL when the sidebar asks", async () => {
    const adapter = new FakeAdapter();
    const core = await startCore(adapter);
    const space = await core.spaces.create({ name: "Work", color: "blue" });
    const docs = adapter.browser.add(space.folderId, "Docs", "https://docs.example/");
    await adapter.send({ type: "openEntry", entryId: docs });
    const [tabId] = adapter.browser.tabs.open.keys();
    adapter.browser.tabs.navigate(tabId!, "https://blog.example/post", "A post");

    await adapter.send({ type: "takeBackEntry", entryId: docs });

    expect(adapter.browser.tabs.open.get(tabId!)?.url).toBe("https://docs.example/");
    await expect(core.pinned.tree()).resolves.toMatchObject({ children: [{ open: true, drifted: false }] });
  });

  it("leaves a takeBackEntry message without an entry id unanswered", () => {
    const adapter = new FakeAdapter();
    void startCore(adapter);

    expect(adapter.send({ type: "takeBackEntry" })).toBeUndefined();
  });
});
