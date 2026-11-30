import { describe, expect, it } from "vitest";
import { startCore } from "../../src/core/core";
import { FakeAdapter } from "./fake-browser";

// ARC-68: a closed pinned entry keeps the favicon its bound tab last showed,
// stored by the core in storage.local and never in the bookmark.
const settled = () => new Promise((done) => setTimeout(done, 0));
/** The storage.local key and the longest data: URL kept, as the PR states them. */
const FAVICONS_KEY = "favicons";
const FAVICON_MAX_LENGTH = 8192;
const ICON = "data:image/png;base64,iVBORw0KGgo=";

interface Entry {
  id: string;
  open: boolean;
  favIconUrl?: string;
}

async function withEntry(adapter = new FakeAdapter()) {
  const core = await startCore(adapter);
  const space = core.spaces.active()!;
  const { browser } = adapter;
  const docs = browser.add(space.folderId, "Docs", "https://docs.example/");
  /** Opens the entry and gives its bound tab a favicon; returns the tab's id. */
  const openWith = async (favIconUrl: string) => {
    await core.pinned.open(docs);
    const tabId = [...browser.tabs.open.keys()].at(-1)!;
    browser.tabList.update(tabId, { favIconUrl });
    await settled();
    return tabId;
  };
  const shown = async (id = docs) => {
    const state = (await adapter.send({ type: "sidebarState" })) as { pinned: { children: Entry[] } };
    return state.pinned.children.find((node) => node.id === id)!;
  };
  return { adapter, browser, core, space, docs, openWith, shown };
}

describe("a closed pinned entry's favicon", () => {
  it("is the data: image its bound tab last showed", async () => {
    const { browser, openWith, shown } = await withEntry();
    const tabId = await openWith(ICON);

    browser.tabs.close(tabId);
    await settled();

    expect(await shown()).toMatchObject({ open: false, favIconUrl: ICON });
  });

  it("is stored in storage.local by the entry's bookmark id, and the bookmark stays unchanged", async () => {
    const { browser, docs, openWith } = await withEntry();

    await openWith(ICON);
    await settled();

    expect(browser.storage.get(FAVICONS_KEY)).toEqual({ version: 1, icons: { [docs]: ICON } });
    expect(browser.subTree(docs)).toMatchObject({ title: "Docs", url: "https://docs.example/" });
  });

  it("follows a new favicon of the bound tab", async () => {
    const { browser, docs, openWith } = await withEntry();
    const tabId = await openWith(ICON);

    browser.tabList.update(tabId, { favIconUrl: "data:image/png;base64,QUJD" });
    await settled();
    await settled();

    expect(browser.storage.get(FAVICONS_KEY)).toEqual({
      version: 1,
      icons: { [docs]: "data:image/png;base64,QUJD" },
    });
  });

  it("is not kept when the tab's favicon is a web address", async () => {
    const { browser, openWith, shown } = await withEntry();
    const tabId = await openWith("https://docs.example/favicon.ico");

    browser.tabs.close(tabId);
    await settled();

    expect(await shown()).not.toHaveProperty("favIconUrl");
    expect(browser.storage.get(FAVICONS_KEY)).toBeUndefined();
  });

  it(`is not kept when it is longer than ${FAVICON_MAX_LENGTH} characters and Firefox cannot decode it`, async () => {
    const { browser, openWith, shown } = await withEntry();
    const big = `data:image/png;base64,${"A".repeat(FAVICON_MAX_LENGTH)}`;
    const tabId = await openWith(big);

    browser.tabs.close(tabId);
    await settled();

    expect(await shown()).not.toHaveProperty("favIconUrl");
  });

  it("is not taken from a page the bound tab drifted to", async () => {
    const { browser, openWith, shown } = await withEntry();
    const tabId = await openWith(ICON);
    browser.tabs.navigate(tabId, "https://elsewhere.example/", "Elsewhere");
    browser.tabList.update(tabId, { favIconUrl: "data:image/png;base64,T1RIRVI=" });
    await settled();
    await settled();

    browser.tabs.close(tabId);
    await settled();

    expect(await shown()).toMatchObject({ open: false, favIconUrl: ICON });
  });

  it("is shown again after Firefox restarts", async () => {
    const { adapter, browser, openWith, docs } = await withEntry();
    const tabId = await openWith(ICON);
    browser.tabs.close(tabId);
    await settled();

    browser.restart();
    const after = new FakeAdapter(browser);
    await startCore(after);

    const state = (await after.send({ type: "sidebarState" })) as { pinned: { children: Entry[] } };
    expect(state.pinned.children).toEqual([expect.objectContaining({ id: docs, favIconUrl: ICON })]);
    expect(adapter).not.toBe(after);
  });

  it("goes away when its entry is deleted", async () => {
    const { browser, docs, openWith } = await withEntry();
    const tabId = await openWith(ICON);
    browser.tabs.close(tabId);
    await settled();

    browser.removeTree(docs);
    await settled();

    expect(browser.storage.get(FAVICONS_KEY)).toEqual({ version: 1, icons: {} });
  });

  it("goes away when the folder holding its entry is deleted", async () => {
    const { browser, core, space } = await withEntry();
    const folder = browser.add(space.folderId, "Folder");
    const inner = browser.add(folder, "Inner", "https://inner.example/");
    await core.pinned.open(inner);
    const tabId = [...browser.tabs.open.keys()].at(-1)!;
    browser.tabList.update(tabId, { favIconUrl: ICON });
    await settled();
    await settled();

    browser.removeTree(folder);
    await settled();

    expect(browser.storage.get(FAVICONS_KEY)).toEqual({ version: 1, icons: {} });
  });

  it("goes away at start when its entry was deleted while the extension did not run", async () => {
    const { browser, docs, openWith } = await withEntry();
    const tabId = await openWith(ICON);
    browser.tabs.close(tabId);
    await settled();

    browser.restart();
    browser.removeTree(docs);
    await startCore(new FakeAdapter(browser));

    expect(browser.storage.get(FAVICONS_KEY)).toEqual({ version: 1, icons: {} });
  });
});

describe("an open pinned entry's favicon", () => {
  it("is its bound tab's own, not the stored one", async () => {
    const { browser, openWith, shown } = await withEntry();
    const tabId = await openWith(ICON);
    browser.tabs.close(tabId);
    await settled();

    await openWith("https://docs.example/favicon.ico");

    expect(await shown()).toMatchObject({ open: true, favIconUrl: "https://docs.example/favicon.ico" });
  });
});
