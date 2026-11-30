import { describe, expect, it } from "vitest";
import { OTHER_BOOKMARKS } from "./fake-browser";
import { pinnedStarted } from "./pinned-started";

const titles = (browser: { children(id: string): { title: string }[] }, id: string) =>
  browser.children(id).map((n) => n.title);

describe("moving inside the Space's folder", () => {
  it("reorders an entry among its siblings", async () => {
    const { pinned, browser, space, add } = await pinnedStarted();
    add("A", "https://a.example/");
    add("B", "https://b.example/");
    const c = add("C", "https://c.example/");

    await pinned.move(c, { parentId: space.folderId, index: 0 });

    expect(titles(browser, space.folderId)).toEqual(["C", "A", "B"]);
  });

  it("moves an entry or a folder into another folder, and the tree shows it", async () => {
    const { pinned, browser, space, add } = await pinnedStarted();
    const projects = add("Projects");
    const docs = add("Docs", "https://docs.example/");
    const archive = add("Archive");
    await pinned.tree();

    await pinned.move(docs, { parentId: projects });
    await pinned.move(archive, { parentId: projects, index: 0 });

    expect(titles(browser, projects)).toEqual(["Archive", "Docs"]);
    expect(await pinned.tree()).toMatchObject({ id: space.folderId, children: [{ id: projects, children: [{ id: archive }, { id: docs }] }] });
  });

  it("keeps a bound entry bound when it moves", async () => {
    const { pinned, add } = await pinnedStarted();
    const projects = add("Projects");
    const docs = add("Docs", "https://docs.example/");
    await pinned.open(docs);

    await pinned.move(docs, { parentId: projects });

    expect(await pinned.tree()).toMatchObject({ children: [{ children: [{ id: docs, open: true }] }] });
  });
});

describe("folders inside the Space's folder", () => {
  it("are created, at the top level or inside another folder", async () => {
    const { pinned, browser, space } = await pinnedStarted();

    const projects = await pinned.createFolder(space.folderId, "Projects");
    const archive = await pinned.createFolder(projects, "Archive");

    expect(browser.nodes.get(projects)).toMatchObject({ parentId: space.folderId, title: "Projects", url: undefined });
    expect(browser.nodes.get(archive)).toMatchObject({ parentId: projects, title: "Archive", url: undefined });
  });

  it("are renamed", async () => {
    const { pinned, browser, add } = await pinnedStarted();
    const projects = add("Projects");

    await pinned.renameFolder(projects, "Clients");

    expect(browser.nodes.get(projects)?.title).toBe("Clients");
  });

  it("are deleted at once when they hold no entry", async () => {
    const { pinned, browser, add } = await pinnedStarted();
    const projects = add("Projects");
    add("Empty", undefined, projects);

    await pinned.deleteFolder(projects);

    expect(browser.nodes.has(projects)).toBe(false);
  });

  it("are not deleted while they hold entries, unless the deletion is confirmed", async () => {
    const { pinned, browser, add } = await pinnedStarted();
    const projects = add("Projects");
    const plan = add("Plan", "https://plan.example/", add("Deep", undefined, projects));

    await expect(pinned.deleteFolder(projects)).rejects.toThrow(/confirm/i);
    await expect(pinned.deleteFolder(projects, { confirmed: false })).rejects.toThrow(/confirm/i);
    expect(browser.nodes.has(plan)).toBe(true);

    await pinned.deleteFolder(projects, { confirmed: true });

    expect(browser.nodes.has(projects)).toBe(false);
    expect(browser.nodes.has(plan)).toBe(false);
  });

  it("refuses an entry where a folder is meant", async () => {
    const { pinned, browser, add } = await pinnedStarted();
    const docs = add("Docs", "https://docs.example/");

    await expect(pinned.renameFolder(docs, "Renamed")).rejects.toThrow();
    await expect(pinned.deleteFolder(docs, { confirmed: true })).rejects.toThrow();
    await expect(pinned.createFolder(docs, "Inside")).rejects.toThrow();
    expect(browser.nodes.get(docs)).toMatchObject({ title: "Docs" });
  });
});

describe("outside the active Space's folder", () => {
  it("the core moves, renames, creates and deletes nothing, and leaves every bookmark as it was", async () => {
    const { pinned, browser, spaces, space, rootId, add } = await pinnedStarted();
    const home = await spaces.create({ name: "Home", color: "green" });
    const homeFolder = add("Recipes", undefined, home.folderId);
    const homeEntry = add("Soup", "https://soup.example/", home.folderId);
    const loose = add("Loose", undefined, OTHER_BOOKMARKS);
    const inside = add("Inside");
    const entry = add("Docs", "https://docs.example/");
    const before = structuredClone([...browser.nodes.values()]);

    const refused = [
      pinned.move(homeEntry, { parentId: space.folderId }),
      pinned.move(entry, { parentId: home.folderId }),
      pinned.move(entry, { parentId: OTHER_BOOKMARKS }),
      pinned.move(space.folderId, { parentId: inside }),
      pinned.move(inside, { parentId: rootId }),
      pinned.createFolder(home.folderId, "New"),
      pinned.createFolder(OTHER_BOOKMARKS, "New"),
      pinned.renameFolder(homeFolder, "Renamed"),
      pinned.renameFolder(loose, "Renamed"),
      pinned.renameFolder(space.folderId, "Renamed"),
      pinned.deleteFolder(homeFolder, { confirmed: true }),
      pinned.deleteFolder(loose, { confirmed: true }),
      pinned.deleteFolder(space.folderId, { confirmed: true }),
      pinned.deleteFolder(rootId, { confirmed: true }),
    ];

    for (const action of refused) await expect(action).rejects.toThrow(/active Space/);
    expect([...browser.nodes.values()]).toEqual(before);
  });

  it("a move into the folder's own subfolder is refused", async () => {
    const { pinned, browser, add } = await pinnedStarted();
    const projects = add("Projects");
    const archive = add("Archive", undefined, projects);

    await expect(pinned.move(projects, { parentId: archive })).rejects.toThrow();
    expect(browser.nodes.get(projects)?.parentId).not.toBe(archive);
  });
});
