import { afterEach, describe, expect, it, vi } from "vitest";
import { startCore } from "../../../src/core/core";
import type { Space } from "../../../src/core/spaces/stored";
import { FakeAdapter, FakeBrowser } from "../fake-browser";

// ARC-114, choice 54: an import adds the file's Spaces, matched to their
// folders and containers, keeps every Space here that holds a pinned or an
// open tab, deletes only empty ones, and moves, renames or deletes no bookmark.
type FileSpace = Omit<Space, "order"> & { order?: number };

/** A settings file of format 1 with these Spaces, the first one active unless named. */
function settingsFile(spaces: FileSpace[], activeSpaceId = spaces[0]!.id): string {
  return JSON.stringify({
    file: "browse-like-with-arc-settings",
    format: 1,
    version: "0.2.0",
    channel: "stable",
    settings: { adoptTabs: true },
    cleanUp: "7d",
    experimental: false,
    activeSpaceId,
    spaces: spaces.map((space, order) => ({ order, ...space })),
    collapsedFolders: [],
    shortcuts: {},
  });
}

const importing = (adapter: FakeAdapter, text: string) => adapter.send({ type: "importSettings", text });

/** The bookmarks and folders, with their titles and places, to compare before and after. */
const bookmarks = (browser: FakeBrowser) => [...browser.nodes.values()].map((node) => ({ ...node }));

/** A core started on a browser that already has the folder "Spaces", as after removing an older version. */
async function startedAfterRemoval(build: (browser: FakeBrowser, rootId: string) => void) {
  const browser = new FakeBrowser();
  const rootId = browser.add("unfiled_____", "Spaces");
  build(browser, rootId);
  const adapter = new FakeAdapter(browser);
  const core = await startCore(adapter);
  return { adapter, browser, core, rootId };
}

describe("importing the Spaces into a new install", () => {
  it("finds each Space's folder by its id and takes its container while Firefox still has it", async () => {
    let work = "";
    let container = "";
    const { adapter, browser, core } = await startedAfterRemoval((browser, rootId) => {
      work = browser.add(rootId, "Work");
      browser.add(work, "Mail", "https://mail.example/");
      container = "firefox-container-old";
      browser.containers.set(container, { name: "Work", color: "purple", icon: "circle" });
    });

    const result = await importing(adapter, settingsFile([{ id: "s-work", name: "Work", color: "purple", containerId: container, folderId: work }]));

    expect(result).toEqual({ outcome: "imported", spaces: 1, leftOut: false });
    expect(core.spaces.list()).toEqual([
      { id: "s-work", name: "Work", color: "purple", order: 0, containerId: container, folderId: work },
    ]);
    expect(core.spaces.active()?.id).toBe("s-work");
    expect(browser.containers.get(container)).toEqual({ name: "Work", color: "purple", icon: "circle" });
  });

  it("finds a folder of the Space's name directly in \"Spaces\" that no Space uses, when its id is gone", async () => {
    let home = "";
    const { adapter, core } = await startedAfterRemoval((browser, rootId) => {
      browser.add(rootId, "Notes");
      home = browser.add(rootId, "Home");
      browser.add(home, "News", "https://news.example/");
    });

    await importing(adapter, settingsFile([{ id: "s-home", name: "Home", color: "green", containerId: "firefox-container-gone", folderId: "gone" }]));

    expect(core.spaces.list()).toEqual([expect.objectContaining({ id: "s-home", name: "Home", folderId: home })]);
  });

  it("makes a new empty folder and a new container, with the Space's name and colour, when neither is there", async () => {
    const { adapter, browser, core, rootId } = await startedAfterRemoval(() => undefined);

    await importing(adapter, settingsFile([{ id: "s-home", name: "Home", color: "green", containerId: "firefox-container-gone", folderId: "gone" }]));

    const [home] = core.spaces.list();
    expect(home).toMatchObject({ id: "s-home", name: "Home", color: "green" });
    expect(browser.nodes.get(home!.folderId)).toMatchObject({ parentId: rootId, title: "Home" });
    expect(browser.children(home!.folderId)).toEqual([]);
    expect(browser.containers.get(home!.containerId)).toEqual({ name: "Home", color: "green", icon: "circle" });
  });

  it("makes a new container when another Space here uses the file's", async () => {
    const { adapter, browser, core } = await startedAfterRemoval(() => undefined);
    const here = core.spaces.active()!;
    browser.tabList.add("https://keep.example/", here.containerId);

    await importing(adapter, settingsFile([{ id: "s-home", name: "Home", color: "green", containerId: here.containerId, folderId: "gone" }]));

    const [home, kept] = core.spaces.list();
    expect(kept).toMatchObject({ id: here.id, containerId: here.containerId });
    expect(home!.containerId).not.toBe(here.containerId);
    expect(browser.containers.get(home!.containerId)).toMatchObject({ name: "Home", color: "green" });
  });

  it("puts the file's Spaces in the file's order and makes the file's active Space active", async () => {
    const { adapter, core } = await startedAfterRemoval(() => undefined);
    const file = settingsFile(
      [
        { id: "s-b", name: "B", color: "red", containerId: "c-b", folderId: "f-b", order: 1 },
        { id: "s-a", name: "A", color: "blue", containerId: "c-a", folderId: "f-a", order: 0 },
      ],
      "s-b",
    );

    await expect(importing(adapter, file)).resolves.toEqual({ outcome: "imported", spaces: 2, leftOut: false });

    expect(core.spaces.list().map((s) => [s.id, s.order])).toEqual([["s-a", 0], ["s-b", 1]]);
    expect(core.spaces.active()?.id).toBe("s-b");
  });
});

describe("the Spaces here that the file does not name", () => {
  const file = settingsFile([{ id: "s-home", name: "Home", color: "green", containerId: "c-gone", folderId: "gone" }]);

  it("deletes a Space that holds neither a pinned nor an open tab, with its empty folder and its container", async () => {
    const { adapter, browser, core } = await startedAfterRemoval(() => undefined);
    const personal = core.spaces.active()!;

    await importing(adapter, file);

    expect(core.spaces.list().map((s) => s.id)).toEqual(["s-home"]);
    expect(browser.nodes.has(personal.folderId)).toBe(false);
    expect(browser.containers.has(personal.containerId)).toBe(false);
  });

  it("keeps a Space that holds a pinned tab, after the file's Spaces", async () => {
    const { adapter, browser, core } = await startedAfterRemoval(() => undefined);
    const personal = core.spaces.active()!;
    browser.add(personal.folderId, "Docs", "https://docs.example/");

    await importing(adapter, file);

    expect(core.spaces.list().map((s) => [s.id, s.order])).toEqual([["s-home", 0], [personal.id, 1]]);
  });

  it("keeps a Space that holds an open tab", async () => {
    const { adapter, browser, core } = await startedAfterRemoval(() => undefined);
    const personal = core.spaces.active()!;
    browser.tabList.add("https://open.example/", personal.containerId);

    await importing(adapter, file);

    expect(core.spaces.list().map((s) => s.id)).toEqual(["s-home", personal.id]);
    expect(browser.containers.has(personal.containerId)).toBe(true);
  });

  it("keeps a Space whose folder holds anything, an empty folder too", async () => {
    const { adapter, browser, core } = await startedAfterRemoval(() => undefined);
    const personal = core.spaces.active()!;
    browser.add(personal.folderId, "Later");

    await importing(adapter, file);

    expect(core.spaces.list().map((s) => s.id)).toEqual(["s-home", personal.id]);
  });
});

describe("importing into the profile that exported", () => {
  it("gives a Space here that has the file's folder the file's name, colour and order, and its folder keeps its title", async () => {
    const adapter = new FakeAdapter();
    const core = await startCore(adapter);
    const personal = core.spaces.active()!;
    const work = (await adapter.send({ type: "createSpace", name: "Work", color: "purple" })) as Space;
    adapter.browser.add(personal.folderId, "Docs", "https://docs.example/");
    adapter.browser.add(work.folderId, "Mail", "https://mail.example/");
    const file = settingsFile(
      [
        { ...work, name: "Office", color: "orange", order: 0 },
        { ...personal, name: "Private", color: "red", order: 1 },
      ],
      work.id,
    );
    const before = bookmarks(adapter.browser);

    await expect(importing(adapter, file)).resolves.toEqual({ outcome: "imported", spaces: 2, leftOut: false });

    expect(core.spaces.list()).toEqual([
      { ...work, name: "Office", color: "orange", order: 0 },
      { ...personal, name: "Private", color: "red", order: 1 },
    ]);
    expect(adapter.browser.containers.get(work.containerId)).toMatchObject({ name: "Office", color: "orange" });
    expect(bookmarks(adapter.browser)).toEqual(before);
  });

  afterEach(() => vi.useRealTimers());

  it("changes nothing more when the same file is imported twice", async () => {
    // The clean-up period starts again at each import (choice 53): the clock stands still.
    vi.useFakeTimers({ toFake: ["Date"] });
    const adapter = new FakeAdapter();
    const core = await startCore(adapter);
    await adapter.send({ type: "createSpace", name: "Work", color: "purple" });
    const { text } = (await adapter.send({ type: "exportSettings" })) as { text: string };
    await importing(adapter, text);
    const once = {
      spaces: core.spaces.list(),
      nodes: bookmarks(adapter.browser),
      containers: [...adapter.browser.containers],
      storage: [...adapter.browser.storage],
    };

    await importing(adapter, text);

    expect(core.spaces.list()).toEqual(once.spaces);
    expect(bookmarks(adapter.browser)).toEqual(once.nodes);
    expect([...adapter.browser.containers]).toEqual(once.containers);
    expect([...adapter.browser.storage]).toEqual(once.storage);
  });
});

describe("a file that is refused", () => {
  it.each([
    ["damaged", "{ not json", { outcome: "damaged" }],
    ["of a newer format", JSON.stringify({ ...JSON.parse(settingsFile([{ id: "s", name: "S", color: "blue", containerId: "c", folderId: "f" }])), format: 2 }), { outcome: "newer" }],
  ])("changes nothing when it is %s", async (_, text, outcome) => {
    const adapter = new FakeAdapter();
    const core = await startCore(adapter);
    await adapter.send({ type: "createSpace", name: "Work", color: "purple" });
    const before = {
      spaces: core.spaces.list(),
      nodes: bookmarks(adapter.browser),
      containers: [...adapter.browser.containers],
      storage: [...adapter.browser.storage],
    };

    await expect(importing(adapter, text)).resolves.toEqual(outcome);

    expect(core.spaces.list()).toEqual(before.spaces);
    expect(bookmarks(adapter.browser)).toEqual(before.nodes);
    expect([...adapter.browser.containers]).toEqual(before.containers);
    expect([...adapter.browser.storage]).toEqual(before.storage);
  });

  it("leaves an importSettings message without the file's text unanswered", async () => {
    const adapter = new FakeAdapter();
    await startCore(adapter);

    expect(adapter.send({ type: "importSettings" })).toBeUndefined();
  });
});

// ARC-118: after a reinstall, the first start (ARC-115) has already made a
// Space of each folder in "Spaces", with a new, empty container.
describe("importing after a first start found the folders", () => {
  it("matches a Space here by its folder's name in \"Spaces\" when the file's folder id is gone, and makes no second folder", async () => {
    let home = "";
    const { adapter, browser, core, rootId } = await startedAfterRemoval((browser, rootId) => {
      home = browser.add(rootId, "Home");
      browser.add(home, "News", "https://news.example/");
    });

    await importing(adapter, settingsFile([{ id: "s-home", name: "Home", color: "green", containerId: "firefox-container-gone", folderId: "gone" }]));

    expect(core.spaces.list()).toEqual([expect.objectContaining({ name: "Home", color: "green", folderId: home })]);
    expect(browser.children(rootId).filter((node) => node.title === "Home")).toHaveLength(1);
  });

  it("gives the matched Space the file's container and deletes its own when no tab is open in its own", async () => {
    let work = "";
    const old = "firefox-container-old";
    const { adapter, browser, core } = await startedAfterRemoval((browser, rootId) => {
      work = browser.add(rootId, "Work");
      browser.containers.set(old, { name: "Work", color: "purple", icon: "circle" });
    });
    const found = core.spaces.list()[0]!;

    await importing(adapter, settingsFile([{ id: "s-work", name: "Work", color: "purple", containerId: old, folderId: work }]));

    expect(core.spaces.list()).toEqual([expect.objectContaining({ folderId: work, containerId: old })]);
    expect(browser.containers.has(found.containerId)).toBe(false);
    expect(browser.containers.get(old)).toEqual({ name: "Work", color: "purple", icon: "circle" });
  });

  it("keeps the matched Space's own container, and leaves the file's alone, when a tab is open in its own", async () => {
    let work = "";
    const old = "firefox-container-old";
    const { adapter, browser, core } = await startedAfterRemoval((browser, rootId) => {
      work = browser.add(rootId, "Work");
      browser.containers.set(old, { name: "Work", color: "purple", icon: "circle" });
    });
    const found = core.spaces.list()[0]!;
    browser.tabList.add("https://open.example/", found.containerId);

    await importing(adapter, settingsFile([{ id: "s-work", name: "Work", color: "purple", containerId: old, folderId: work }]));

    expect(core.spaces.list()).toEqual([expect.objectContaining({ folderId: work, containerId: found.containerId })]);
    expect(browser.containers.has(found.containerId)).toBe(true);
    expect(browser.containers.has(old)).toBe(true);
  });
});
