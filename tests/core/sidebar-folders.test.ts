import { describe, expect, it } from "vitest";
import { startCore } from "../../src/core/core";
import { FOLDERS_KEY } from "../../src/core/sidebar/folders";
import { FakeAdapter } from "./fake-browser";

// ARC-33: folders expand and collapse in the sidebar, and keep that state
// across a restart. It is the one thing the sidebar decides on its own; the
// core stores it for the sidebar.
describe("the folders' open or closed state", () => {
  async function withFolder() {
    const adapter = new FakeAdapter();
    const core = await startCore(adapter);
    const space = core.spaces.active()!;
    const folder = adapter.browser.add(space.folderId, "Projects");
    return { adapter, folder };
  }

  const collapsed = async (adapter: FakeAdapter) =>
    ((await adapter.send({ type: "sidebarState" })) as { collapsed: string[] }).collapsed;

  it("expands every folder until the user collapses it", async () => {
    const { adapter } = await withFolder();

    expect(await collapsed(adapter)).toEqual([]);
  });

  it("collapses a folder and expands it again when the sidebar asks", async () => {
    const { adapter, folder } = await withFolder();

    await adapter.send({ type: "setFolderOpen", folderId: folder, open: false });
    expect(await collapsed(adapter)).toEqual([folder]);

    await adapter.send({ type: "setFolderOpen", folderId: folder, open: true });
    expect(await collapsed(adapter)).toEqual([]);
  });

  it("keeps a collapsed folder collapsed across a restart", async () => {
    const { adapter, folder } = await withFolder();
    await adapter.send({ type: "setFolderOpen", folderId: folder, open: false });

    const again = new FakeAdapter(adapter.browser);
    await startCore(again);

    expect(await collapsed(again)).toEqual([folder]);
    expect(adapter.browser.storage.get(FOLDERS_KEY)).toEqual({ version: 1, collapsed: [folder] });
  });

  it("leaves a setFolderOpen message without a folder id or open flag unanswered", () => {
    const adapter = new FakeAdapter();
    void startCore(adapter);

    expect(adapter.send({ type: "setFolderOpen", folderId: 7, open: false })).toBeUndefined();
    expect(adapter.send({ type: "setFolderOpen", folderId: "bm1" })).toBeUndefined();
  });
});
