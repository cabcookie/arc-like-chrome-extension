import { describe, expect, it } from "vitest";
import { startCore } from "../../src/core/core";
import { FakeAdapter } from "./fake-browser";

// ARC-71: a favicon over the cap of 8192 characters is scaled down to 32 × 32
// px by the browser, then kept if it now fits.
const settled = async () => {
  for (let i = 0; i < 5; i++) await new Promise((done) => setTimeout(done, 0));
};
const FAVICONS_KEY = "favicons";
const FAVICON_MAX_LENGTH = 8192;
const LARGE = `data:image/png;base64,${"L".repeat(FAVICON_MAX_LENGTH)}`;
const SCALED = "data:image/png;base64,U0NBTEVE";
const SVG = "data:image/svg+xml;base64,PHN2Zy8+";

interface Entry {
  id: string;
  open: boolean;
  favIconUrl?: string;
}

async function withEntry() {
  const adapter = new FakeAdapter();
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
  const closedEntry = async (tabId: number) => {
    browser.tabs.close(tabId);
    await settled();
    const state = (await adapter.send({ type: "sidebarState" })) as { pinned: { children: Entry[] } };
    return state.pinned.children.find((node) => node.id === docs)!;
  };
  return { browser, docs, openWith, closedEntry };
}

describe("a favicon over the cap", () => {
  it("is scaled down to 32 × 32 px and kept for the closed entry", async () => {
    const { browser, docs, openWith, closedEntry } = await withEntry();
    browser.decodable.set(LARGE, SCALED);

    const tabId = await openWith(LARGE);

    expect(browser.scaledDown).toEqual([{ url: LARGE, size: 32 }]);
    expect(browser.storage.get(FAVICONS_KEY)).toEqual({ version: 1, icons: { [docs]: SCALED } });
    expect(await closedEntry(tabId)).toMatchObject({ open: false, favIconUrl: SCALED });
  });

  it("is not kept when the browser cannot decode it", async () => {
    const { browser, openWith, closedEntry } = await withEntry();

    const tabId = await openWith(LARGE);

    expect(browser.scaledDown).toEqual([{ url: LARGE, size: 32 }]);
    expect(browser.storage.get(FAVICONS_KEY)).toBeUndefined();
    expect(await closedEntry(tabId)).not.toHaveProperty("favIconUrl");
  });

  it("is not kept when it is still over the cap once scaled down", async () => {
    const { browser, openWith, closedEntry } = await withEntry();
    browser.decodable.set(LARGE, `data:image/png;base64,${"S".repeat(FAVICON_MAX_LENGTH)}`);

    const tabId = await openWith(LARGE);

    expect(browser.storage.get(FAVICONS_KEY)).toBeUndefined();
    expect(await closedEntry(tabId)).not.toHaveProperty("favIconUrl");
  });

  it("is scaled down once, not again on every later change", async () => {
    const { browser, openWith } = await withEntry();
    browser.decodable.set(LARGE, SCALED);
    const tabId = await openWith(LARGE);

    browser.tabList.update(tabId, { title: "Docs, again" });
    await settled();
    browser.tabList.add("https://other.example/", browser.tabList.open.get(tabId)!.containerId);
    await settled();

    expect(browser.scaledDown).toHaveLength(1);
  });

  it("replaces the kept icon once scaled down", async () => {
    const { browser, docs, openWith } = await withEntry();
    browser.decodable.set(LARGE, SCALED);
    const tabId = await openWith(SVG);

    browser.tabList.update(tabId, { favIconUrl: LARGE });
    await settled();

    expect(browser.storage.get(FAVICONS_KEY)).toEqual({ version: 1, icons: { [docs]: SCALED } });
  });
});

describe("a favicon within the cap", () => {
  it("is kept as it is, an SVG icon too, without scaling", async () => {
    const { browser, docs, openWith, closedEntry } = await withEntry();

    const tabId = await openWith(SVG);

    expect(browser.scaledDown).toEqual([]);
    expect(browser.storage.get(FAVICONS_KEY)).toEqual({ version: 1, icons: { [docs]: SVG } });
    expect(await closedEntry(tabId)).toMatchObject({ favIconUrl: SVG });
  });
});

describe("a favicon that is a web address", () => {
  it("is never handed over to be scaled down, so nothing is fetched", async () => {
    const { browser, openWith } = await withEntry();

    await openWith(`https://docs.example/${"x".repeat(FAVICON_MAX_LENGTH)}.png`);

    expect(browser.scaledDown).toEqual([]);
    expect(browser.storage.get(FAVICONS_KEY)).toBeUndefined();
  });
});
