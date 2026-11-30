import { describe, expect, it } from "vitest";
import { startCore } from "../../src/core/core";
import { FakeAdapter } from "./fake-browser";

// Requirement 8 (ARC-39): Firefox's "Ctrl+Tab cycles through tabs in recently
// used order" skips hidden tabs, so the core hides the tabs of every Space but
// the active one, and Ctrl+Tab stays inside the active Space (ARC-16).

/**
 * A core with Spaces Work (active), Home and Club; Work and Home have two tabs
 * each, and Home's tabs are hidden. The core's first Space, Personal, is gone.
 */
async function threeSpaces(adapter = new FakeAdapter()) {
  const core = await startCore(adapter);
  const personal = core.spaces.active()!;
  const work = await core.spaces.create({ name: "Work", color: "blue" });
  const home = await core.spaces.create({ name: "Home", color: "green" });
  const club = await core.spaces.create({ name: "Club", color: "pink" });
  const { tabs, tabVisibility } = adapter.browser;
  const w1 = tabs.add("https://work.example/1", work.containerId).id;
  const w2 = tabs.add("https://work.example/2", work.containerId).id;
  const h1 = tabs.add("https://home.example/1", home.containerId).id;
  const h2 = tabs.add("https://home.example/2", home.containerId).id;
  tabVisibility.use(h2);
  tabVisibility.use(h1);
  tabVisibility.use(w1);
  tabVisibility.use(w2);
  await core.spaces.switchTo(work.id);
  await core.spaces.delete(personal.id);
  return { adapter, browser: adapter.browser, core, work, home, club, w1, w2, h1, h2 };
}

describe("switching Spaces", () => {
  it("shows the new Space's tabs, focuses the one last used there, and hides every other Space's tabs", async () => {
    const { browser, core, work, home, w1, w2, h1, h2 } = await threeSpaces();

    await core.spaces.switchTo(home.id);
    expect(browser.tabs.focused).toBe(h1);
    expect(browser.tabVisibility.hiddenIds()).toEqual([w1, w2]);

    await core.spaces.switchTo(work.id);
    expect(browser.tabs.focused).toBe(w2);
    expect(browser.tabVisibility.hiddenIds()).toEqual([h1, h2]);
  });

  it("focuses before it hides, because Firefox cannot hide the active tab", async () => {
    const { browser, core, home, w2 } = await threeSpaces();
    expect(browser.tabs.focused).toBe(w2);

    await core.spaces.switchTo(home.id);

    expect(browser.tabVisibility.hidden.has(w2)).toBe(true);
  });

  it("does the same when the switch comes from a Space key", async () => {
    const { adapter, browser, h1, w1, w2 } = await threeSpaces();

    await adapter.browser.pressCommand("switch-space-2");

    expect(browser.tabs.focused).toBe(h1);
    expect(browser.tabVisibility.hiddenIds()).toEqual([w1, w2]);
  });

  it("opens a new tab in the Space's container when the Space has no tab", async () => {
    const { browser, core, club, w1, w2, h1, h2 } = await threeSpaces();

    await core.spaces.switchTo(club.id);

    const clubTabs = [...browser.tabList.open.values()].filter((t) => t.containerId === club.containerId);
    expect(clubTabs).toEqual([expect.objectContaining({ url: "about:newtab", active: true })]);
    expect(browser.tabVisibility.hiddenIds()).toEqual([w1, w2, h1, h2]);
  });

  it("never hides a tab outside every Space: default container, other containers, private windows", async () => {
    const { browser, core, home, w1, w2 } = await threeSpaces();
    // about:blank, so adoption (ARC-21) leaves the tab in the default container.
    const outside = browser.tabs.add("about:blank", "firefox-default").id;
    browser.containers.set("firefox-container-99", { name: "Shopping", color: "red", icon: "cart" });
    const otherContainer = browser.tabs.add("https://shop.example/", "firefox-container-99").id;
    const privateTab = browser.tabList.add("https://private.example/", "firefox-private").id;

    await core.spaces.switchTo(home.id);

    expect(browser.tabVisibility.hiddenIds()).toEqual([w1, w2]);
    for (const id of [outside, otherContainer, privateTab]) {
      expect(browser.tabVisibility.hidden.has(id), `tab ${id}`).toBe(false);
    }
  });
});

describe("at start", () => {
  it("hides the tabs of every Space but the active one, and shows the active Space's", async () => {
    const { browser, home, w1, w2, h1, h2 } = await threeSpaces();
    browser.tabVisibility.hidden.add(w1);

    browser.restart();
    await startCore(new FakeAdapter(browser));

    const renumbered = [...browser.tabList.open.values()];
    const homeIds = renumbered.filter((t) => t.containerId === home.containerId).map((t) => t.id);
    expect(browser.tabVisibility.hiddenIds()).toEqual(homeIds);
    expect(homeIds).toHaveLength(2);
    expect([w1, w2, h1, h2].some((id) => browser.tabList.open.has(id))).toBe(false);
  });
});

describe("deleting a Space", () => {
  it("shows the deleted Space's tabs, so none is left hidden", async () => {
    const { browser, core, home, h1, h2 } = await threeSpaces();
    expect(browser.tabVisibility.hiddenIds()).toEqual([h1, h2]);

    await core.spaces.delete(home.id);

    expect(browser.tabVisibility.hiddenIds()).toEqual([]);
  });

  it("switches to the next Space properly when the active Space is deleted", async () => {
    const { browser, core, work, home, w1, w2, h1 } = await threeSpaces();
    const c1 = browser.tabs.add("https://club.example/", core.spaces.list()[2]!.containerId).id;
    await core.spaces.switchTo(home.id);
    await core.spaces.switchTo(work.id);

    await core.spaces.delete(work.id);

    expect(core.spaces.active()?.id).toBe(home.id);
    expect(browser.tabs.focused).toBe(h1);
    expect(browser.tabVisibility.hiddenIds()).toEqual([c1]);
    expect(browser.tabVisibility.hidden.has(w1) || browser.tabVisibility.hidden.has(w2)).toBe(false);
  });
});
