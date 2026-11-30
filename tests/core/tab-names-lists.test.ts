import { describe, expect, it } from "vitest";
import { startCore } from "../../src/core/core";
import { FakeAdapter } from "./fake-browser";
import { pinnedStarted, restartPinned } from "./pinned-started";

// A pinned tab's name (ARC-76) is no page's title: the extension's own lists
// keep the page's title for a tab that shows its entry's name.

const ENTRY_URL = "https://claude.ai/code/session_1";
const settled = () => new Promise((done) => setTimeout(done, 0));

describe("the temporary tabs", () => {
  it("list an unpinned tab with its page's own title, even before the page has it back", async () => {
    const adapter = new FakeAdapter();
    const core = await startCore(adapter);
    const { browser } = adapter;
    const space = core.spaces.active()!;
    const entryId = browser.add(space.folderId, "ARC-76 session", ENTRY_URL);
    await core.pinned.open(entryId);
    const [tabId] = browser.tabs.open.keys();
    browser.tabs.navigate(tabId!, ENTRY_URL, "Claude Code");
    await expect.poll(() => browser.tabs.open.get(tabId!)?.title).toBe("ARC-76 session");
    browser.tabTitles.restoreGate = new Promise(() => undefined);

    browser.removeTree(entryId);
    await expect.poll(() => core.pinned.isBoundTab(tabId!)).toBe(false);
    await settled();

    expect(core.temporaryTabs.list()).toEqual([expect.objectContaining({ id: tabId, title: "Claude Code" })]);
  });
});

describe("after Firefox restarts", () => {
  it("a bound tab on its pinned page shows its entry's name again", async () => {
    const setup = await pinnedStarted();
    const entryId = setup.add("ARC-76 session", ENTRY_URL);
    await setup.pinned.open(entryId);
    const [tabId] = setup.browser.tabs.open.keys();
    setup.browser.tabs.navigate(tabId!, ENTRY_URL, "Claude Code");
    await expect.poll(() => setup.browser.tabTitles.calls.length).toBe(1);

    const restarted = await restartPinned(setup.adapter);
    const [newId] = restarted.browser.tabs.open.keys();

    await expect
      .poll(() => restarted.browser.tabTitles.calls.at(-1))
      .toEqual({ op: "name", tabId: newId, name: "ARC-76 session" });
  });
});

describe("on 500 entries", () => {
  const BUDGET_MS = 100;

  it(`shows a renamed entry's name, and gives a drifted tab its title back, in under ${BUDGET_MS} ms`, async () => {
    const setup = await pinnedStarted();
    const entries = Array.from({ length: 500 }, (_, i) => setup.add(`Entry ${i}`, `https://example.com/${i}`));
    for (const id of entries) await setup.pinned.open(id);
    const tabIds = [...setup.browser.tabs.open.keys()];
    tabIds.forEach((tabId, i) => setup.browser.tabs.navigate(tabId, `https://example.com/${i}`, `Page ${i}`));
    await expect.poll(() => setup.browser.tabTitles.shown.size).toBe(500);

    let start = performance.now();
    setup.browser.rename(entries[250]!, "Renamed");
    await expect.poll(() => setup.browser.tabTitles.shown.get(tabIds[250]!), { interval: 1 }).toBe("Renamed");
    expect(performance.now() - start, "rename").toBeLessThan(BUDGET_MS);

    start = performance.now();
    setup.browser.tabs.navigate(tabIds[499]!, "https://example.com/elsewhere");
    await expect.poll(() => setup.browser.tabTitles.shown.has(tabIds[499]!), { interval: 1 }).toBe(false);
    expect(performance.now() - start, "drift").toBeLessThan(BUDGET_MS);
  });
});
