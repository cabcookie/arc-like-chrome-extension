import { describe, expect, it } from "vitest";
import { readBindings } from "../../src/core/pinned/bindings";
import { FakeAdapter } from "./fake-browser";
import { pinnedStarted } from "./pinned-started";

// A pinned tab's name after the extension reloads or updates (ARC-77): the
// page script's state is gone, and the tab still shows the name. The new core
// hands the new script the page's own title it kept in the binding, so a
// drift or an unpin gives that title back.

const ENTRY_URL = "https://claude.ai/code/session_1";

/** A bound tab that shows its entry's name, after the extension reloaded. */
async function reloadedWhileNamed() {
  const setup = await pinnedStarted();
  const entryId = setup.add("ARC-77 session", ENTRY_URL);
  await setup.pinned.open(entryId);
  const [tabId] = setup.browser.tabs.open.keys();
  setup.browser.tabs.navigate(tabId!, ENTRY_URL, "Claude Code");
  await expect.poll(() => setup.browser.tabs.open.get(tabId!)?.title).toBe("ARC-77 session");

  setup.browser.reloadExtension();
  const reloaded = await pinnedStarted(new FakeAdapter(setup.browser));
  await expect.poll(() => reloaded.browser.tabTitles.calls.length).toBe(2);
  return { ...reloaded, entryId, tabId: tabId! };
}

describe("after the extension reloads", () => {
  it("a tab that shows its entry's name gets its page's own title back on a drift", async () => {
    const { browser, tabId } = await reloadedWhileNamed();

    browser.tabs.navigate(tabId, "https://claude.ai/code/session_2");

    await expect.poll(() => browser.tabs.open.get(tabId)?.title).toBe("Claude Code");
  });

  it("a tab that shows its entry's name gets its page's own title back when the entry is unpinned", async () => {
    const { browser, entryId, tabId } = await reloadedWhileNamed();

    browser.removeTree(entryId);

    await expect.poll(() => browser.tabs.open.get(tabId)?.title).toBe("Claude Code");
  });

  it("the binding keeps the page's own title, not the name the tab shows", async () => {
    const { adapter } = await reloadedWhileNamed();

    const [binding] = await readBindings(adapter.storage);

    expect(binding?.title).toBe("Claude Code");
  });
});

describe("when the tab drifts after the reload, before the new core starts", () => {
  it("gets its page's own title back once the core starts", async () => {
    const setup = await pinnedStarted();
    const entryId = setup.add("ARC-77 session", ENTRY_URL);
    await setup.pinned.open(entryId);
    const [tabId] = setup.browser.tabs.open.keys();
    setup.browser.tabs.navigate(tabId!, ENTRY_URL, "Claude Code");
    await expect.poll(() => setup.browser.tabs.open.get(tabId!)?.title).toBe("ARC-77 session");
    setup.browser.reloadExtension();
    setup.browser.tabs.navigate(tabId!, "https://claude.ai/code/session_2");

    const { browser } = await pinnedStarted(new FakeAdapter(setup.browser));

    await expect.poll(() => browser.tabs.open.get(tabId!)?.title).toBe("Claude Code");
    expect(browser.tabTitles.calls.at(-1)).toEqual({ op: "restore", tabId });
  });
});
