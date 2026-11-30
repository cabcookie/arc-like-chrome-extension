import { describe, expect, it } from "vitest";
import { startCore } from "../../src/core/core";
import type { BookmarkNode } from "../../src/core/adapter";
import { FakeAdapter, OTHER_BOOKMARKS } from "./fake-browser";

// Importing a bookmark folder into a Space (requirement 9, ARC-59; choices 15
// to 17 of docs/design/sidebar.md): the folder's bookmarks and subfolders are
// copied, in order, to the end of the Space's pinned tabs, and the folder
// itself stays as it was. Undo deletes exactly the copies.

const TOOLBAR = "toolbar_____";
const ROOT = "root________";

/** A folder in the picker's list, as the core answers `importableFolders`. */
interface Folder {
  id: string;
  title: string;
  count: number;
  children: Folder[];
}

/**
 * A started core with the Spaces Personal (active, with "Mail" pinned) and
 * Work, and the folder "Old work links" in Other Bookmarks: Wiki, a
 * separator, a smart folder, the subfolder Travel with Flights, and Expenses.
 */
async function withFolder() {
  const adapter = new FakeAdapter();
  const { browser } = adapter;
  browser.nodes.set(TOOLBAR, { id: TOOLBAR, parentId: ROOT, title: "Bookmarks Toolbar" });
  const core = await startCore(adapter);
  const personal = core.spaces.active()!;
  const work = await core.spaces.create({ name: "Work", color: "green" });
  const mail = browser.add(personal.folderId, "Mail", "https://mail.example/");
  const source = browser.add(OTHER_BOOKMARKS, "Old work links");
  browser.add(source, "Team wiki", "https://wiki.example/");
  browser.addSeparator(source);
  browser.add(source, "Most visited", "place:sort=8&maxResults=10");
  const travel = browser.add(source, "Travel");
  browser.add(travel, "Flights", "https://flights.example/");
  browser.add(source, "Expenses", "https://expenses.example/");
  browser.add(TOOLBAR, "News", "https://news.example/");
  await settled();
  return { adapter, browser, core, personal, work, mail, source, travel };
}

/** Lets the core's queued work run. */
const settled = () => new Promise((done) => setTimeout(done, 0));

/** A tree with ids and parent ids left out, to compare copies with their source. */
const shape = (node: BookmarkNode | undefined): unknown =>
  node && {
    title: node.title,
    kind: node.kind,
    ...(node.url === undefined ? {} : { url: node.url }),
    ...(node.children ? { children: node.children.map(shape) } : {}),
  };

const titles = (node: BookmarkNode | undefined) => node?.children?.map((child) => child.title);

const find = (folders: Folder[], title: string): Folder | undefined => {
  for (const folder of folders) {
    if (folder.title === title) return folder;
    const inside = find(folder.children, title);
    if (inside) return inside;
  }
  return undefined;
};

describe("the folders the picker lists", () => {
  it("are every bookmark folder in Firefox, with their subfolders, but not Spaces nor anything in it", async () => {
    const { adapter } = await withFolder();

    const folders = (await adapter.send({ type: "importableFolders" })) as Folder[];

    expect(folders.map((f) => f.title)).toEqual(["Other Bookmarks", "Bookmarks Toolbar"]);
    const other = find(folders, "Other Bookmarks")!;
    expect(other.children.map((f) => f.title)).toEqual(["Old work links"]);
    expect(find(other.children, "Old work links")?.children.map((f) => f.title)).toEqual(["Travel"]);
    expect(find(folders, "Spaces")).toBeUndefined();
    expect(find(folders, "Personal")).toBeUndefined();
  });

  it("count the bookmarks in each folder and in the folders inside it, without separators and smart folders", async () => {
    const { adapter } = await withFolder();

    const folders = (await adapter.send({ type: "importableFolders" })) as Folder[];

    expect(find(folders, "Old work links")?.count).toBe(3);
    expect(find(folders, "Travel")?.count).toBe(1);
    expect(find(folders, "Bookmarks Toolbar")?.count).toBe(1);
    // Mail, pinned in a Space, is not counted in Other Bookmarks.
    expect(find(folders, "Other Bookmarks")?.count).toBe(3);
  });
});

describe("importing a folder", () => {
  it("copies its bookmarks and subfolders, in order, to the end of the Space's pinned tabs, as its contents", async () => {
    const { adapter, browser, personal, source } = await withFolder();

    await adapter.send({ type: "importFolder", spaceId: personal.id, folderId: source });

    const space = browser.subTree(personal.folderId);
    expect(titles(space)).toEqual(["Mail", "Team wiki", "Travel", "Expenses"]);
    expect(shape(space?.children?.[2])).toEqual({
      title: "Travel",
      kind: "folder",
      children: [{ title: "Flights", kind: "bookmark", url: "https://flights.example/" }],
    });
    expect(space?.children?.[1]?.url).toBe("https://wiki.example/");
  });

  it("leaves out separators and smart folders", async () => {
    const { adapter, browser, personal, source } = await withFolder();

    await adapter.send({ type: "importFolder", spaceId: personal.id, folderId: source });

    const space = browser.subTree(personal.folderId)!;
    const all = JSON.stringify(space);
    expect(all).not.toContain("place:");
    expect(all).not.toContain('"separator"');
  });

  it("never moves, changes or deletes the folder, its bookmarks, their order or their names", async () => {
    const { adapter, browser, personal, source } = await withFolder();
    const before = browser.subTree(source);

    await adapter.send({ type: "importFolder", spaceId: personal.id, folderId: source });

    expect(browser.subTree(source)).toEqual(before);
    expect(browser.nodes.get(source)?.parentId).toBe(OTHER_BOOKMARKS);
  });

  it("answers how many bookmarks it copied, and until when the import can be undone", async () => {
    const { adapter, personal, source } = await withFolder();
    const now = Date.now();

    const answer = (await adapter.send({ type: "importFolder", spaceId: personal.id, folderId: source })) as {
      importId: string;
      count: number;
      undoUntil: number;
    };

    expect(answer.count).toBe(3);
    expect(typeof answer.importId).toBe("string");
    expect(answer.undoUntil).toBeGreaterThanOrEqual(now + 5_000);
    expect(answer.undoUntil).toBeLessThanOrEqual(Date.now() + 5_000);
  });

  it("copies into the Space it was asked for, also when that Space is not the active one", async () => {
    const { adapter, browser, core, personal, work, source } = await withFolder();

    await adapter.send({ type: "importFolder", spaceId: work.id, folderId: source });

    expect(titles(browser.subTree(work.folderId))).toEqual(["Team wiki", "Travel", "Expenses"]);
    expect(titles(browser.subTree(personal.folderId))).toEqual(["Mail"]);
    expect(core.spaces.active()?.id).toBe(personal.id);
  });

  it("does not pin a copy of the active tab's page to that tab, nor move it to the tab's Space", async () => {
    const { adapter, browser, core, personal, work, source } = await withFolder();
    const tab = browser.tabs.add("https://wiki.example/", personal.containerId);
    browser.tabs.activate(tab.id);
    await settled();

    await adapter.send({ type: "importFolder", spaceId: work.id, folderId: source });
    await settled();

    expect(titles(browser.subTree(work.folderId))).toEqual(["Team wiki", "Travel", "Expenses"]);
    expect(titles(browser.subTree(personal.folderId))).toEqual(["Mail"]);
    expect(core.pinned.isBoundTab(tab.id)).toBe(false);
  });

  it("copies Other Bookmarks without the folder Spaces in it", async () => {
    const { adapter, browser, work } = await withFolder();

    await adapter.send({ type: "importFolder", spaceId: work.id, folderId: OTHER_BOOKMARKS });

    expect(titles(browser.subTree(work.folderId))).toEqual(["Old work links"]);
  });

  it("refuses a folder inside Spaces, and the folder Spaces itself", async () => {
    const { adapter, browser, personal, work } = await withFolder();
    const spacesRoot = browser.nodes.get(personal.folderId)!.parentId!;

    await expect(adapter.send({ type: "importFolder", spaceId: work.id, folderId: personal.folderId })).rejects.toThrow();
    await expect(adapter.send({ type: "importFolder", spaceId: work.id, folderId: spacesRoot })).rejects.toThrow();
    expect(titles(browser.subTree(work.folderId))).toEqual([]);
  });

  it("refuses a bookmark that is no folder, and a Space that does not exist", async () => {
    const { adapter, browser, work, source } = await withFolder();
    const wiki = browser.children(source)[0]!.id;

    await expect(adapter.send({ type: "importFolder", spaceId: work.id, folderId: wiki })).rejects.toThrow();
    await expect(adapter.send({ type: "importFolder", spaceId: "nope", folderId: source })).rejects.toThrow();
    expect(titles(browser.subTree(work.folderId))).toEqual([]);
  });
});

describe("undoing an import", () => {
  const imported = async () => {
    const setup = await withFolder();
    const { adapter, work, source } = setup;
    const answer = (await adapter.send({ type: "importFolder", spaceId: work.id, folderId: source })) as {
      importId: string;
    };
    return { ...setup, importId: answer.importId };
  };

  it("deletes the copies, and leaves the folder and the Space's other pinned tabs as they were", async () => {
    const { adapter, browser, work, source, importId } = await imported();
    const older = browser.add(work.folderId, "Older", "https://older.example/", { index: 0 });
    const before = browser.subTree(source);

    await adapter.send({ type: "undoImport", importId });

    expect(browser.children(work.folderId).map((n) => n.id)).toEqual([older]);
    expect(browser.subTree(source)).toEqual(before);
  });

  it("keeps what the user added inside a copied folder meanwhile, and that folder with it", async () => {
    const { adapter, browser, work, importId } = await imported();
    const travel = browser.children(work.folderId).find((n) => n.title === "Travel")!.id;
    const added = browser.add(travel, "Hotels", "https://hotels.example/");

    await adapter.send({ type: "undoImport", importId });

    expect(titles(browser.subTree(work.folderId))).toEqual(["Travel"]);
    expect(browser.children(travel).map((n) => n.id)).toEqual([added]);
  });

  it("is refused once its 5 seconds are over, and deletes nothing", async () => {
    const { adapter, browser, work, importId } = await imported();
    const realNow = Date.now;
    Date.now = () => realNow() + 5_001;
    try {
      await expect(adapter.send({ type: "undoImport", importId })).rejects.toThrow();
    } finally {
      Date.now = realNow;
    }

    expect(titles(browser.subTree(work.folderId))).toEqual(["Team wiki", "Travel", "Expenses"]);
  });

  it("works once: a second undo is refused", async () => {
    const { adapter, importId } = await imported();

    await adapter.send({ type: "undoImport", importId });

    await expect(adapter.send({ type: "undoImport", importId })).rejects.toThrow();
  });
});

// ARC-63: the Space's folder can be gone when an import starts, for example
// after Firefox's first-run import of its default bookmarks erased it.
describe("importing into a Space whose folder is gone", () => {
  it("recreates the Space's folder under the root folder and copies into it", async () => {
    const { adapter, browser, core, work, source } = await withFolder();
    browser.removeTree(work.folderId);

    await adapter.send({ type: "importFolder", spaceId: work.id, folderId: source });

    const repaired = core.spaces.list().find((s) => s.id === work.id)!;
    expect(repaired.folderId).not.toBe(work.folderId);
    expect(browser.nodes.get(repaired.folderId)).toMatchObject({ title: "Work", parentId: core.spaces.rootFolderId() });
    expect(titles(browser.subTree(repaired.folderId))).toEqual(["Team wiki", "Travel", "Expenses"]);
  });

  it("recreates the root folder too, and still leaves the imported folder as it was", async () => {
    const { adapter, browser, core, work, source } = await withFolder();
    const before = structuredClone(browser.subTree(source));
    browser.removeTree(core.spaces.rootFolderId());

    await adapter.send({ type: "importFolder", spaceId: work.id, folderId: source });

    const roots = browser.children(OTHER_BOOKMARKS).filter((n) => n.title === "Spaces" && n.url === undefined);
    expect(roots).toHaveLength(1);
    const repaired = core.spaces.list().find((s) => s.id === work.id)!;
    expect(browser.nodes.get(repaired.folderId)?.parentId).toBe(roots[0]!.id);
    expect(titles(browser.subTree(repaired.folderId))).toEqual(["Team wiki", "Travel", "Expenses"]);
    expect(browser.subTree(source)).toEqual(before);
  });
});
