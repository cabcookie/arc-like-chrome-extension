import { describe, expect, it } from "vitest";
import { startCore } from "../../src/core/core";
import { FakeAdapter, OTHER_BOOKMARKS, type FakeBrowser } from "./fake-browser";

// ARC-63: on a new profile, Firefox imports its default bookmarks after
// start-up with `replace: true`, which erases every bookmark first, the root
// folder "Spaces" the core just created included. The core then finds or
// recreates the root folder and the Spaces' folders once, and retries.

/** What Firefox's first-run import does to Other Bookmarks: it empties it. */
const eraseOtherBookmarks = (browser: FakeBrowser) => {
  for (const node of browser.children(OTHER_BOOKMARKS)) browser.removeTree(node.id);
};

const rootFolders = (browser: FakeBrowser) =>
  browser.children(OTHER_BOOKMARKS).filter((n) => n.title === "Spaces" && n.url === undefined);

async function started() {
  const adapter = new FakeAdapter();
  const core = await startCore(adapter);
  return { adapter, browser: adapter.browser, core };
}

describe("when the root folder \"Spaces\" disappears after start-up", () => {
  it("creates a Space all the same, in one new root folder with every Space's folder", async () => {
    const { adapter, browser, core } = await started();
    eraseOtherBookmarks(browser);

    const work = (await adapter.send({ type: "createSpace", name: "Work", color: "green" })) as { folderId: string };

    const [root] = rootFolders(browser);
    expect(rootFolders(browser)).toHaveLength(1);
    expect(browser.children(root!.id).map((n) => n.title)).toEqual(["Personal", "Work"]);
    for (const space of core.spaces.list()) expect(browser.nodes.get(space.folderId)?.parentId).toBe(root!.id);
    expect(browser.nodes.get(work.folderId)?.title).toBe("Work");
  });

  it("creates one root folder, not two, when two creates fail at once", async () => {
    const { adapter, browser } = await started();
    eraseOtherBookmarks(browser);

    await Promise.all([
      adapter.send({ type: "createSpace", name: "Work", color: "green" }),
      adapter.send({ type: "createSpace", name: "Home", color: "red" }),
    ]);

    expect(rootFolders(browser)).toHaveLength(1);
    expect(browser.children(rootFolders(browser)[0]!.id).map((n) => n.title).sort()).toEqual(["Home", "Personal", "Work"]);
  });

  it("finds a folder \"Spaces\" that took the old one's place, instead of creating a second one", async () => {
    const { adapter, browser } = await started();
    eraseOtherBookmarks(browser);
    const imported = browser.add(OTHER_BOOKMARKS, "Spaces");

    await adapter.send({ type: "createSpace", name: "Work", color: "green" });

    expect(rootFolders(browser).map((n) => n.id)).toEqual([imported]);
  });

  it("keeps a Space's folder that still exists, with its pinned entries and bound tab", async () => {
    const { adapter, browser, core } = await started();
    const personal = core.spaces.active()!;
    const entry = browser.add(personal.folderId, "Example", "https://example.com/");
    await core.pinned.open(entry);
    const [tab] = await adapter.tabList.all();
    browser.move(personal.folderId, OTHER_BOOKMARKS);
    browser.removeTree(rootFolders(browser)[0]!.id);

    await adapter.send({ type: "createSpace", name: "Work", color: "green" });

    expect(core.spaces.active()?.folderId).toBe(personal.folderId);
    expect(browser.nodes.get(entry)?.parentId).toBe(personal.folderId);
    expect(core.pinned.isBoundTab(tab!.id)).toBe(true);
  });

  it("leaves every bookmark outside its own folders untouched", async () => {
    const { adapter, browser } = await started();
    eraseOtherBookmarks(browser);
    const mine = browser.add(OTHER_BOOKMARKS, "Mozilla Firefox");
    browser.add(mine, "Get Help", "https://support.mozilla.org/");
    const before = structuredClone([...browser.nodes.values()]);

    await adapter.send({ type: "createSpace", name: "Work", color: "green" });

    for (const node of before) expect(browser.nodes.get(node.id)).toEqual(node);
  });
});

describe("when a Space's folder disappears after start-up", () => {
  it("renames the Space all the same, in a recreated folder under the root folder", async () => {
    const { adapter, browser, core } = await started();
    const personal = core.spaces.active()!;
    browser.removeTree(personal.folderId);

    await adapter.send({ type: "editSpace", spaceId: personal.id, name: "Home", color: personal.color });

    const repaired = core.spaces.active()!;
    expect(browser.nodes.get(repaired.folderId)).toMatchObject({ title: "Home", parentId: rootFolders(browser)[0]!.id });
  });

  it("shows the active Space's recreated, empty folder in the sidebar's tree", async () => {
    const { browser, core } = await started();
    const personal = core.spaces.active()!;
    browser.removeTree(rootFolders(browser)[0]!.id);

    const tree = await core.pinned.tree();

    expect(tree).toMatchObject({ id: core.spaces.active()!.folderId, children: [] });
    expect(core.spaces.active()!.folderId).not.toBe(personal.folderId);
    expect(rootFolders(browser)).toHaveLength(1);
  });
});
