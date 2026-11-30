import { describe, expect, it } from "vitest";
import { pinnedStarted } from "./pinned-started";

// A pinned tab's name (ARC-76): while a bound tab is on its pinned page, the
// tab shows its entry's name as its title; once it drifts, or the entry is
// unpinned, the page's own title comes back.

const ENTRY_URL = "https://claude.ai/code/session_1";

/** A started core with one entry "ARC-76 session" opened, its page loaded with the title "Claude Code". */
async function boundSession() {
  const setup = await pinnedStarted();
  const entryId = setup.add("ARC-76 session", ENTRY_URL);
  await setup.pinned.open(entryId);
  const [tabId] = setup.browser.tabs.open.keys();
  setup.browser.tabs.navigate(tabId!, ENTRY_URL, "Claude Code");
  return { ...setup, entryId, tabId: tabId! };
}

const titleOf = (setup: Awaited<ReturnType<typeof pinnedStarted>>, tabId: number) =>
  setup.browser.tabs.open.get(tabId)?.title;

describe("a bound tab on its pinned page", () => {
  it("shows its entry's name once its page has loaded", async () => {
    const setup = await boundSession();

    await expect.poll(() => titleOf(setup, setup.tabId)).toBe("ARC-76 session");
    expect(setup.browser.tabTitles.calls).toEqual([{ op: "name", tabId: setup.tabId, name: "ARC-76 session" }]);
  });

  it("shows the name again after a new load of the same page", async () => {
    const setup = await boundSession();
    await expect.poll(() => titleOf(setup, setup.tabId)).toBe("ARC-76 session");

    setup.browser.tabs.navigate(setup.tabId, ENTRY_URL, "Claude Code");

    await expect.poll(() => titleOf(setup, setup.tabId)).toBe("ARC-76 session");
  });

  it("shows the entry's new name at once when the entry is renamed", async () => {
    const setup = await boundSession();
    await expect.poll(() => titleOf(setup, setup.tabId)).toBe("ARC-76 session");

    await setup.pinned.editEntry(setup.entryId, { title: "Renamed session" });

    await expect.poll(() => titleOf(setup, setup.tabId)).toBe("Renamed session");
  });

  it("shows the name for a tab pinned while it was open", async () => {
    const setup = await pinnedStarted();
    const tab = setup.browser.tabs.add(ENTRY_URL, setup.space.containerId);
    setup.browser.tabs.navigate(tab.id, ENTRY_URL, "Claude Code");
    setup.browser.tabs.activate(tab.id);

    setup.add("Pinned session", ENTRY_URL);

    await expect.poll(() => titleOf(setup, tab.id)).toBe("Pinned session");
  });

  it("asks no script of a page that is not http or https, and nothing breaks", async () => {
    const setup = await pinnedStarted();
    const entryId = setup.add("Blank", "about:blank");
    await setup.pinned.open(entryId);
    const [tabId] = setup.browser.tabs.open.keys();
    setup.browser.tabs.navigate(tabId!, "about:blank", "New Tab");
    await setup.pinned.tree();

    // Firefox 140 ESR runs a script in about:blank, where later releases refuse it.
    expect(setup.browser.tabTitles.calls).toEqual([]);
    expect(titleOf(setup, tabId!)).toBe("New Tab");
    expect((await setup.pinned.tree())!.children[0]).toMatchObject({ open: true, drifted: false });
  });
});

describe("a bound tab that drifts", () => {
  it("gets its page's own title back when the page changes its URL itself", async () => {
    const setup = await boundSession();
    await expect.poll(() => titleOf(setup, setup.tabId)).toBe("ARC-76 session");

    setup.browser.tabs.navigate(setup.tabId, "https://claude.ai/code/session_2");

    await expect.poll(() => titleOf(setup, setup.tabId)).toBe("Claude Code");
    expect(setup.browser.tabTitles.shown.has(setup.tabId)).toBe(false);
  });

  it("shows its new page's own title after a new load, and asks no restore of a page that has no name", async () => {
    const setup = await boundSession();
    await expect.poll(() => titleOf(setup, setup.tabId)).toBe("ARC-76 session");

    setup.browser.tabs.navigate(setup.tabId, "https://blog.example/post", "A post");

    await expect.poll(() => setup.browser.tabTitles.calls.at(-1)).toEqual({ op: "restore", tabId: setup.tabId });
    expect(titleOf(setup, setup.tabId)).toBe("A post");
  });

  it("shows the name again once it is back on its pinned page", async () => {
    const setup = await boundSession();
    setup.browser.tabs.navigate(setup.tabId, "https://claude.ai/code/session_2");
    await expect.poll(() => titleOf(setup, setup.tabId)).toBe("Claude Code");

    setup.browser.tabs.navigate(setup.tabId, ENTRY_URL);

    await expect.poll(() => titleOf(setup, setup.tabId)).toBe("ARC-76 session");
  });

  it("keeps the page's own title, not the name, for its drift label", async () => {
    const setup = await boundSession();
    await expect.poll(() => titleOf(setup, setup.tabId)).toBe("ARC-76 session");
    setup.browser.tabTitles.restoreGate = new Promise(() => undefined);

    setup.browser.tabs.navigate(setup.tabId, "https://claude.ai/code/session_2");

    await expect
      .poll(async () => (await setup.pinned.tree())!.children[0])
      .toMatchObject({ drifted: true, current: { title: "Claude Code", url: "https://claude.ai/code/session_2" } });
  });

  it("keeps the name out of the binding in storage.local", async () => {
    const setup = await boundSession();
    await expect.poll(() => titleOf(setup, setup.tabId)).toBe("ARC-76 session");
    await setup.pinned.tree();

    expect(JSON.stringify(setup.browser.storage.get("bindings"))).not.toContain("ARC-76 session");
  });
});

describe("a named tab that is no longer bound", () => {
  it("gets its page's own title back when its entry is unpinned", async () => {
    const setup = await boundSession();
    await expect.poll(() => titleOf(setup, setup.tabId)).toBe("ARC-76 session");

    setup.browser.removeTree(setup.entryId);

    await expect.poll(() => titleOf(setup, setup.tabId)).toBe("Claude Code");
  });

  it("asks nothing of a tab that closed", async () => {
    const setup = await boundSession();
    await expect.poll(() => titleOf(setup, setup.tabId)).toBe("ARC-76 session");

    setup.browser.tabs.close(setup.tabId);
    await setup.pinned.tree();

    expect(setup.browser.tabTitles.calls.filter((call) => call.op === "restore")).toEqual([]);
  });
});
