import { describe, expect, it } from "vitest";
import { Pinned } from "../../src/core/pinned/pinned";
import { FakeAdapter } from "./fake-browser";
import { pinnedStarted } from "./pinned-started";
import { started } from "./started";

describe("the pinned tree", () => {
  it("is the active Space's folder, with its folders and entries in the folder's order", async () => {
    const { pinned, space, add } = await pinnedStarted();
    const docs = add("Docs", "https://docs.example/");
    const projects = add("Projects");
    const plan = add("Plan", "https://plan.example/", projects);
    add("Archive", undefined, projects);

    expect(await pinned.tree()).toEqual({
      kind: "folder",
      id: space.folderId,
      title: "Work",
      children: [
        { kind: "entry", id: docs, title: "Docs", url: "https://docs.example/", open: false, drifted: false },
        {
          kind: "folder",
          id: projects,
          title: "Projects",
          children: [
            { kind: "entry", id: plan, title: "Plan", url: "https://plan.example/", open: false, drifted: false },
            { kind: "folder", id: expect.any(String), title: "Archive", children: [] },
          ],
        },
      ],
    });
  });

  it("is undefined while there is no Space", async () => {
    const adapter = new FakeAdapter();
    const { spaces } = await started(adapter);
    const pinned = new Pinned(adapter, spaces);
    await pinned.start();

    expect(await pinned.tree()).toBeUndefined();
  });

  it("shows another Space's folder after a switch", async () => {
    const { pinned, spaces, add } = await pinnedStarted();
    const home = await spaces.create({ name: "Home", color: "green" });
    add("Recipes", "https://recipes.example/", home.folderId);
    await pinned.tree();

    await spaces.switchTo(home.id);

    expect(await pinned.tree()).toMatchObject({ id: home.folderId, children: [{ title: "Recipes" }] });
  });

  it("follows changes made outside the extension: added, renamed, moved and removed bookmarks", async () => {
    const { pinned, browser, add } = await pinnedStarted();
    const docs = add("Docs", "https://docs.example/");
    const folder = add("Projects");
    const old = add("Old", "https://old.example/");
    await pinned.tree();

    add("Mail", "https://mail.example/");
    browser.rename(docs, "Documents");
    browser.move(docs, folder);
    browser.removeTree(old);

    expect(await pinned.tree()).toMatchObject({
      children: [
        { title: "Projects", children: [{ id: docs, title: "Documents" }] },
        { title: "Mail", url: "https://mail.example/" },
      ],
    });
  });

  it("ignores separators", async () => {
    const { pinned, browser, space } = await pinnedStarted();
    browser.addSeparator(space.folderId);

    expect((await pinned.tree())?.children).toEqual([]);
  });
});
