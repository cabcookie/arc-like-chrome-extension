import { describe, expect, it } from "vitest";
import { BINDINGS_KEY } from "../../src/core/pinned/bindings";
import { pinnedStarted, restartPinned } from "./pinned-started";

// Drift (GENESIS.md, requirement 4): a bound tab that navigates away from its
// entry's URL stays bound, and its entry shows as drifted.

interface Entry {
  id: string;
  title: string;
  url: string;
  open: boolean;
  drifted: boolean;
  current?: { title: string; url: string };
}

const entry = (tree: unknown, id: string) =>
  (tree as { children: Entry[] }).children.find((n) => n.id === id);

/** A started core with one entry "Docs" opened as its bound tab. */
async function boundDocs(url = "https://docs.example/guide") {
  const setup = await pinnedStarted();
  const docs = setup.add("Docs", url);
  await setup.pinned.open(docs);
  const [tabId] = setup.browser.tabs.open.keys();
  return { ...setup, docs, tabId: tabId! };
}

describe("a bound tab that navigates away", () => {
  it("stays bound, and its entry shows as drifted with the tab's title and URL", async () => {
    const { pinned, browser, docs, tabId } = await boundDocs();

    browser.tabs.navigate(tabId, "https://blog.example/post", "A post");

    await expect.poll(async () => entry(await pinned.tree(), docs)).toMatchObject({
      title: "Docs",
      url: "https://docs.example/guide",
      open: true,
      drifted: true,
      current: { title: "A post", url: "https://blog.example/post" },
    });
  });

  it("adds no entry and never changes the bookmark", async () => {
    const { pinned, browser, docs, tabId, space } = await boundDocs();

    browser.tabs.navigate(tabId, "https://blog.example/post", "A post");
    await expect.poll(async () => entry(await pinned.tree(), docs)?.drifted).toBe(true);

    expect((await pinned.tree())!.children).toHaveLength(1);
    expect(browser.children(space.folderId)).toEqual([
      expect.objectContaining({ id: docs, title: "Docs", url: "https://docs.example/guide" }),
    ]);
  });

  it("keeps the tab's last known URL and title in the binding in storage.local", async () => {
    const { pinned, browser, docs, tabId, space } = await boundDocs();

    browser.tabs.navigate(tabId, "https://blog.example/post", "A post");
    await pinned.tree();

    expect(browser.storage.get(BINDINGS_KEY)).toEqual({
      version: 1,
      bindings: [
        { entryId: docs, tabId, url: "https://blog.example/post", title: "A post", containerId: space.containerId },
      ],
    });
  });

  it("is no longer drifted once the tab comes back to the entry's URL", async () => {
    const { pinned, browser, docs, tabId } = await boundDocs();
    browser.tabs.navigate(tabId, "https://blog.example/post", "A post");
    await expect.poll(async () => entry(await pinned.tree(), docs)?.drifted).toBe(true);

    browser.tabs.navigate(tabId, "https://docs.example/guide", "The guide");

    await expect.poll(async () => entry(await pinned.tree(), docs)).toMatchObject({ open: true, drifted: false });
    expect(entry(await pinned.tree(), docs)?.current).toBeUndefined();
  });

  it("focuses its bound tab when the entry opens again, and does not navigate it", async () => {
    const { pinned, browser, docs, tabId } = await boundDocs();
    browser.tabs.navigate(tabId, "https://blog.example/post", "A post");
    browser.tabs.add("https://other.example/", "firefox-default");
    browser.tabs.focused = undefined;

    await pinned.open(docs);

    expect(browser.tabs.focused).toBe(tabId);
    expect(browser.tabs.open.get(tabId)?.url).toBe("https://blog.example/post");
    expect(browser.tabs.open.size).toBe(2);
    expect(entry(await pinned.tree(), docs)).toMatchObject({ drifted: true });
  });

  it("is found again after a restart of Firefox through its last known URL, still drifted", async () => {
    const { adapter, pinned, browser, docs, tabId } = await boundDocs();
    browser.tabs.navigate(tabId, "https://blog.example/post", "A post");
    await pinned.tree();

    const after = await restartPinned(adapter);
    const [restored] = after.browser.tabs.open.keys();

    expect(entry(await after.pinned.tree(), docs)).toMatchObject({
      open: true,
      drifted: true,
      current: { title: "A post", url: "https://blog.example/post" },
    });
    await after.pinned.open(docs);
    expect(after.browser.tabs.open.size).toBe(1);
    expect(after.browser.tabs.focused).toBe(restored);
  });
});

describe("taking a drifted entry back", () => {
  it("navigates its bound tab to the entry's URL and clears the drift at once", async () => {
    const { pinned, browser, adapter, docs, tabId } = await boundDocs();
    browser.tabs.navigate(tabId, "https://blog.example/post", "A post");
    // The tab will report its new page later; the drift clears before that.
    adapter.tabs.navigate = async (id, url) => void browser.tabs.open.set(id, { ...browser.tabs.open.get(id)!, url });

    await pinned.takeBack(docs);

    expect(browser.tabs.open.get(tabId)?.url).toBe("https://docs.example/guide");
    expect(browser.tabs.open.size).toBe(1);
    expect(entry(await pinned.tree(), docs)).toMatchObject({ open: true, drifted: false });
    expect(browser.storage.get(BINDINGS_KEY)).toMatchObject({
      bindings: [{ entryId: docs, tabId, url: "https://docs.example/guide" }],
    });
  });

  it("refuses an entry that has no bound tab, and opens nothing", async () => {
    const { pinned, browser, add } = await pinnedStarted();
    const docs = add("Docs", "https://docs.example/");

    await expect(pinned.takeBack(docs)).rejects.toThrow();
    expect(browser.tabs.open.size).toBe(0);
  });

  it("refuses an entry outside the active Space's folder", async () => {
    const { pinned, spaces, docs, tabId, browser } = await boundDocs();
    browser.tabs.navigate(tabId, "https://blog.example/post", "A post");
    const home = await spaces.create({ name: "Home", color: "green" });
    await spaces.switchTo(home.id);

    await expect(pinned.takeBack(docs)).rejects.toThrow();
    expect(browser.tabs.open.get(tabId)?.url).toBe("https://blog.example/post");
  });
});

describe("a bound tab that redirects while it loads", () => {
  it("has not drifted when only the scheme or fragment changed", async () => {
    const { pinned, browser, docs, tabId } = await boundDocs("http://docs.example/guide");

    browser.tabs.navigate(tabId, "https://docs.example/guide#top", "The guide");
    await pinned.tree();

    expect(entry(await pinned.tree(), docs)).toMatchObject({ open: true, drifted: false });
    expect(browser.storage.get(BINDINGS_KEY)).toMatchObject({
      bindings: [{ url: "https://docs.example/guide#top" }],
    });
  });

  it("has drifted when it ends on another query", async () => {
    const { pinned, browser, docs, tabId } = await boundDocs("https://video.example/watch?v=A");

    browser.tabs.navigate(tabId, "https://video.example/watch?v=B", "Another video");

    await expect.poll(async () => entry(await pinned.tree(), docs)?.drifted).toBe(true);
  });

  it("has drifted when it ends on another path", async () => {
    const { pinned, browser, docs, tabId } = await boundDocs("https://docs.example/guide");

    browser.tabs.navigate(tabId, "https://docs.example/login", "Sign in");

    await expect.poll(async () => entry(await pinned.tree(), docs)?.drifted).toBe(true);
  });
});

describe("a link opened from a bound tab in a new tab", () => {
  it("is a temporary tab: no second bound tab, no new entry, and the entry does not drift", async () => {
    const { pinned, browser, docs, tabId, space } = await boundDocs();

    // Cmd+click, middle-click or target=_blank: Firefox opens a new tab in the
    // same container, which then loads the link.
    const opened = browser.tabs.add("about:blank", space.containerId);
    browser.tabs.navigate(opened.id, "https://blog.example/post", "A post");
    await pinned.tree();

    const tree = (await pinned.tree())!;
    expect(tree.children).toHaveLength(1);
    expect(entry(tree, docs)).toMatchObject({ open: true, drifted: false });
    expect(browser.storage.get(BINDINGS_KEY)).toMatchObject({ bindings: [{ entryId: docs, tabId }] });
    expect(browser.children(space.folderId)).toHaveLength(1);
  });
});
