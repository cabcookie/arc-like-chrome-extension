import { describe, expect, it } from "vitest";
import { BINDINGS_KEY } from "../../src/core/pinned/bindings";
import { FakeAdapter } from "./fake-browser";
import { pinnedStarted, restartPinned } from "./pinned-started";

const entry = (tree: unknown, id: string) =>
  (tree as { children: { id: string; open?: boolean }[] }).children.find((n) => n.id === id);

describe("bindings in storage.local", () => {
  it("are stored when an entry opens and removed when its tab closes", async () => {
    const { pinned, browser, space, add } = await pinnedStarted();
    const docs = add("Docs", "https://docs.example/");

    await pinned.open(docs);
    const [tabId] = browser.tabs.open.keys();

    expect(browser.storage.get(BINDINGS_KEY)).toEqual({
      version: 1,
      bindings: [{ entryId: docs, tabId, url: "https://docs.example/", containerId: space.containerId }],
    });

    browser.tabs.close(tabId!);
    await pinned.tree();

    expect(browser.storage.get(BINDINGS_KEY)).toEqual({ version: 1, bindings: [] });
  });
});

describe("after a restart of Firefox", () => {
  it("rebinds the restored tab, which has a new id, so the entry shows open and opens no second tab", async () => {
    const { adapter, pinned, add } = await pinnedStarted();
    const docs = add("Docs", "https://docs.example/");
    await pinned.open(docs);

    const after = await restartPinned(adapter);
    const [restored] = after.browser.tabs.open.keys();

    expect(entry(await after.pinned.tree(), docs)).toMatchObject({ open: true });
    await after.pinned.open(docs);
    expect(after.browser.tabs.open.size).toBe(1);
    expect(after.browser.tabs.focused).toBe(restored);
    expect(after.browser.storage.get(BINDINGS_KEY)).toMatchObject({ bindings: [{ entryId: docs, tabId: restored }] });
  });

  it("leaves an entry closed when its tab was not restored", async () => {
    const { adapter, pinned, add } = await pinnedStarted();
    const docs = add("Docs", "https://docs.example/");
    await pinned.open(docs);
    adapter.browser.tabs.open.clear();

    const after = await restartPinned(adapter);

    expect(entry(await after.pinned.tree(), docs)).toMatchObject({ open: false });
    expect(after.browser.storage.get(BINDINGS_KEY)).toEqual({ version: 1, bindings: [] });
  });

  it("binds no tab to an entry that had no bound tab, even one showing the entry's URL", async () => {
    const { adapter, space, add } = await pinnedStarted();
    const docs = add("Docs", "https://docs.example/");
    adapter.browser.tabs.add("https://docs.example/", space.containerId);

    const after = await restartPinned(adapter);

    expect(entry(await after.pinned.tree(), docs)).toMatchObject({ open: false });
  });

  it("binds only a tab in the Space's container, and only one tab per entry", async () => {
    const { adapter, pinned, space, add } = await pinnedStarted();
    const docs = add("Docs", "https://docs.example/");
    adapter.browser.tabs.add("https://docs.example/", "firefox-default");
    await pinned.open(docs);
    adapter.browser.tabs.add("https://docs.example/", space.containerId);

    const after = await restartPinned(adapter);

    const bindings = (after.browser.storage.get(BINDINGS_KEY) as { bindings: { tabId: number }[] }).bindings;
    expect(bindings).toHaveLength(1);
    expect(after.browser.tabs.open.get(bindings[0]!.tabId)?.containerId).toBe(space.containerId);
  });

  it("drops the binding of an entry the user removed while Firefox was closed", async () => {
    const { adapter, pinned, add } = await pinnedStarted();
    const docs = add("Docs", "https://docs.example/");
    await pinned.open(docs);
    adapter.browser.nodes.delete(docs); // no event reaches the core: Firefox was closed

    const after = await restartPinned(adapter);

    expect(after.browser.storage.get(BINDINGS_KEY)).toEqual({ version: 1, bindings: [] });
  });

  it("starts with no bindings when storage.local holds nothing it can read", async () => {
    const adapter = new FakeAdapter();
    adapter.browser.storage.set(BINDINGS_KEY, { version: 7, bindings: "garbled" });

    const { pinned, add } = await pinnedStarted(adapter);
    const docs = add("Docs", "https://docs.example/");

    expect(entry(await pinned.tree(), docs)).toMatchObject({ open: false });
  });
});

describe("after the background script restarts while Firefox runs", () => {
  it("keeps the binding to the same tab, by its id, among tabs of the same URL", async () => {
    const { adapter, pinned, space, add } = await pinnedStarted();
    const docs = add("Docs", "https://docs.example/");
    adapter.browser.tabs.add("https://docs.example/", space.containerId);
    await pinned.open(docs);
    const bound = [...adapter.browser.tabs.open.keys()][1];

    const after = await pinnedStarted(new FakeAdapter(adapter.browser));

    expect(after.browser.storage.get(BINDINGS_KEY)).toMatchObject({ bindings: [{ entryId: docs, tabId: bound }] });
  });
});

describe("removing a bound entry", () => {
  it("drops its binding, in the browser's bookmark manager or by Sync, and leaves the tab open", async () => {
    const { pinned, browser, add } = await pinnedStarted();
    const folder = add("Projects");
    const plan = add("Plan", "https://plan.example/", folder);
    await pinned.open(plan);

    browser.removeTree(folder);
    await pinned.tree();

    expect(browser.storage.get(BINDINGS_KEY)).toEqual({ version: 1, bindings: [] });
    expect(browser.tabs.open.size).toBe(1);
  });
});
