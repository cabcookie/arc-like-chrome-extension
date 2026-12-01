import { describe, expect, it } from "vitest";
import { startCore } from "../../../src/core/core";
import type { PinnedFolder } from "../../../src/core/pinned/tree";
import type { SidebarState } from "../../../src/core/sidebar/state";
import { FakeAdapter } from "../fake-browser";

// ARC-93: the sidebar's state names the pinned split pairs, behind the flag
// "split-pairs"; with the flag off a "◫ " folder is an ordinary folder.
async function withPairFolder({ flag }: { flag: boolean }) {
  const adapter = new FakeAdapter();
  const core = await startCore(adapter);
  if (flag) await adapter.send({ type: "setExperimental", on: true });
  const { browser } = adapter;
  const space = core.spaces.active()!;
  const folderId = browser.add(space.folderId, "◫ Docs + Mail");
  browser.add(folderId, "Docs", "https://docs.example/");
  browser.add(folderId, "Mail", "https://mail.example/");
  const state = async () => (await adapter.send({ type: "sidebarState" })) as SidebarState;
  const folder = async () => (await state()).pinned.children[0] as PinnedFolder;
  return { adapter, browser, folderId, folder };
}

describe("a pinned split pair in the sidebar's state", () => {
  it("is a folder that names its pair while the flag is on", async () => {
    const { folder, folderId } = await withPairFolder({ flag: true });

    expect(await folder()).toMatchObject({ kind: "folder", id: folderId, title: "◫ Docs + Mail", pair: { name: "Docs + Mail" } });
    expect((await folder()).children.map((c) => c.title)).toEqual(["Docs", "Mail"]);
  });

  it("is an ordinary folder with two pinned tabs while the flag is off", async () => {
    const { folder } = await withPairFolder({ flag: false });

    expect(await folder()).not.toHaveProperty("pair");
    expect((await folder()).children).toHaveLength(2);
  });

  it("is an ordinary folder once one of its bookmarks is removed", async () => {
    const { browser, folder, folderId } = await withPairFolder({ flag: true });

    browser.removeTree(browser.children(folderId)[1]!.id);

    expect(await folder()).not.toHaveProperty("pair");
  });

  it("is an ordinary folder once a separator is added to it", async () => {
    const { browser, folder, folderId } = await withPairFolder({ flag: true });

    browser.addSeparator(folderId);

    expect(await folder()).not.toHaveProperty("pair");
  });
});
