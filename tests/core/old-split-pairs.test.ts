import { describe, expect, it } from "vitest";
import { startCore } from "../../src/core/core";
import { FakeAdapter } from "./fake-browser";

// ARC-121: the owner dropped split pairs (requirement 5). What an older
// version left behind stays, and the core treats it as nothing special.

/** A started core with the experimental switch on, as an older version stored it, and an old pair's folder. */
async function withOldPair() {
  const adapter = new FakeAdapter();
  adapter.browser.storage.set("experimental", { version: 1, on: true });
  adapter.browser.session.set("splitPairs", { version: 1, pairs: [[1, 2]] });
  const core = await startCore(adapter);
  const space = core.spaces.active()!;
  const folder = adapter.browser.add(space.folderId, "◫ A + B");
  const left = adapter.browser.add(folder, "A", "https://a.example/");
  const right = adapter.browser.add(folder, "B", "https://b.example/");
  return { adapter, core, folder, left, right };
}

describe("a folder an older version pinned as a split pair", () => {
  it("shows as an ordinary folder with its two pinned tabs and its whole name", async () => {
    const { adapter, folder, left, right } = await withOldPair();

    const state = (await adapter.send({ type: "sidebarState" })) as { pinned: { children: unknown[] } };

    expect(state.pinned.children).toEqual([
      {
        kind: "folder",
        id: folder,
        title: "◫ A + B",
        children: [
          expect.objectContaining({ kind: "entry", id: left, title: "A" }),
          expect.objectContaining({ kind: "entry", id: right, title: "B" }),
        ],
      },
    ]);
  });

  it("gives the sidebar's state no windows of split pairs", async () => {
    const { adapter } = await withOldPair();

    await expect(adapter.send({ type: "sidebarState" })).resolves.not.toHaveProperty("pairWindows");
  });

  it("is no pinned pair the core opens, renames or unpins", async () => {
    const { adapter, folder } = await withOldPair();

    expect(adapter.send({ type: "openSplitPair", pairId: folder, area: { left: 0, top: 0, width: 800, height: 600 } })).toBeUndefined();
    expect(adapter.send({ type: "renameSplitPair", pairId: folder, name: "C" })).toBeUndefined();
    expect(adapter.send({ type: "unpinSplitPair", pairId: folder })).toBeUndefined();
    expect(adapter.send({ type: "pinSplitPair", tabId: 1 })).toBeUndefined();
  });
});

describe("the experimental features", () => {
  it("leave split pairs out", async () => {
    const { adapter } = await withOldPair();

    const features = (await adapter.send({ type: "experimentalFeatures" })) as { id: string }[];

    expect(features.map((feature) => feature.id)).toEqual(["command-bar", "temporary-tab-clean-up"]);
  });
});
