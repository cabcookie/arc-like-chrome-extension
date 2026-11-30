import { describe, expect, it } from "vitest";
import { BINDINGS_KEY } from "../../src/core/pinned/bindings";
import { FakeAdapter } from "./fake-browser";
import { pinnedStarted, restartPinned } from "./pinned-started";

// A bound tab that navigates while the core is not running (ARC-32): when
// Firefox ran on, the binding keeps its tab by id and container, and the entry
// shows as drifted; when Firefox restarted, matching stays by URL.

const entry = (tree: unknown, id: string) =>
  (tree as { children: { id: string }[] }).children.find((n) => n.id === id);

/** Opens an entry, then its bound tab navigates while no core runs. */
async function navigatedWhileStopped(stop: (adapter: FakeAdapter) => void) {
  const started = await pinnedStarted();
  const docs = started.add("Docs", "https://docs.example/");
  await started.pinned.open(docs);
  const [tabId] = started.browser.tabs.open.keys();
  stop(started.adapter);
  started.browser.tabs.navigate(tabId!, "https://elsewhere.example/page", "Elsewhere");
  return { ...started, docs, tabId: tabId! };
}

describe("after the background script restarts while Firefox runs", () => {
  it("keeps the binding of a tab that navigated meanwhile, and shows the entry as drifted", async () => {
    const { browser, docs, tabId } = await navigatedWhileStopped((a) => a.browser.stopCore());

    const after = await pinnedStarted(new FakeAdapter(browser));

    expect(entry(await after.pinned.tree(), docs)).toMatchObject({
      open: true,
      drifted: true,
      current: { title: "Elsewhere", url: "https://elsewhere.example/page" },
    });
    expect(after.pinned.isBoundTab(tabId)).toBe(true);
    expect(browser.storage.get(BINDINGS_KEY)).toMatchObject({
      bindings: [{ entryId: docs, tabId, url: "https://elsewhere.example/page", title: "Elsewhere" }],
    });
  });

  it("drops the binding of a tab that closed meanwhile, and binds no other tab of its URL", async () => {
    const { adapter, pinned, space, add, browser } = await pinnedStarted();
    const docs = add("Docs", "https://docs.example/");
    await pinned.open(docs);
    const [tabId] = browser.tabs.open.keys();
    adapter.browser.stopCore();
    browser.tabs.close(tabId!);
    browser.tabs.add("https://docs.example/", space.containerId);

    const after = await pinnedStarted(new FakeAdapter(browser));

    expect(entry(await after.pinned.tree(), docs)).toMatchObject({ open: false });
    expect(browser.storage.get(BINDINGS_KEY)).toEqual({ version: 1, bindings: [] });
  });
});

describe("after the extension reloads or updates while Firefox runs", () => {
  it("keeps the binding of a tab that navigated meanwhile, and shows the entry as drifted", async () => {
    const { browser, docs, tabId } = await navigatedWhileStopped((a) => a.browser.reloadExtension());

    const after = await pinnedStarted(new FakeAdapter(browser));

    expect(entry(await after.pinned.tree(), docs)).toMatchObject({
      open: true,
      drifted: true,
      current: { title: "Elsewhere", url: "https://elsewhere.example/page" },
    });
    expect(after.pinned.isBoundTab(tabId)).toBe(true);
  });
});

describe("after a restart of Firefox", () => {
  it("binds no tab that shows another URL than the binding's, even one that now has the stored tab id", async () => {
    const { pinned, space, add, browser } = await pinnedStarted();
    const docs = add("Docs", "https://docs.example/");
    await pinned.open(docs);
    const [bound] = browser.tabs.open.keys();
    browser.tabs.close(bound!);
    browser.tabs.add("https://elsewhere.example/", space.containerId);
    browser.restart();
    // Firefox gave the other tab, in the same container, the id the bound tab had.
    const [other] = browser.tabs.open.keys();
    const stored = browser.storage.get(BINDINGS_KEY) as { bindings: { tabId: number }[] };
    stored.bindings[0]!.tabId = other!;

    const after = await pinnedStarted(new FakeAdapter(browser));

    expect(entry(await after.pinned.tree(), docs)).toMatchObject({ open: false });
  });
});
