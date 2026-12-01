import { describe, expect, it, vi } from "vitest";
import { startCore } from "../../src/core/core";
import { FakeAdapter } from "./fake-browser";

// ARC-107: Firefox itself can select a tab of another Space, which the core
// hid: on quit, it selects the tab whose page asks "Leave page?" and shows it
// again (ARC-90). The core then switches to that tab's Space, as the user's
// own switch does, so the sidebar shows the Space of the tab in view and the
// other Spaces' tabs are hidden.

const settled = async () => {
  for (let i = 0; i < 5; i++) await new Promise((done) => setTimeout(done, 0));
};

/** A core with Spaces Work (active), Home and Club; Work and Home have two tabs each, Home's hidden. */
async function threeSpaces() {
  const adapter = new FakeAdapter();
  const core = await startCore(adapter);
  const personal = core.spaces.active()!;
  const work = await core.spaces.create({ name: "Work", color: "blue" });
  const home = await core.spaces.create({ name: "Home", color: "green" });
  const club = await core.spaces.create({ name: "Club", color: "pink" });
  const { browser } = adapter;
  const w1 = browser.tabs.add("https://work.example/1", work.containerId).id;
  const w2 = browser.tabs.add("https://work.example/2", work.containerId).id;
  const h1 = browser.tabs.add("https://home.example/1", home.containerId).id;
  const h2 = browser.tabs.add("https://home.example/2", home.containerId).id;
  browser.tabVisibility.use(h2);
  browser.tabVisibility.use(h1);
  await core.spaces.switchTo(work.id);
  await core.spaces.delete(personal.id);
  browser.tabVisibility.use(w2);
  await settled();
  return { adapter, browser, core, work, home, club, w1, w2, h1, h2 };
}

describe("a tab of another Space that Firefox selects", () => {
  it("switches to the tab's Space and hides the other Spaces' tabs", async () => {
    const { browser, core, home, w1, w2, h1 } = await threeSpaces();
    expect(browser.tabVisibility.hiddenIds()).toContain(h1);

    // Firefox selects the hidden tab and shows it again, as on quit with a "Leave page?" prompt.
    browser.tabVisibility.hidden.delete(h1);
    browser.tabVisibility.use(h1);
    await settled();

    expect(core.spaces.active()?.id).toBe(home.id);
    expect(browser.tabs.focused).toBe(h1);
    expect(browser.tabVisibility.hiddenIds()).toEqual([w1, w2]);
  });

  it("sends the sidebar its state with the tab's Space as the active one", async () => {
    const { adapter, browser, home, h1 } = await threeSpaces();
    const sidebar = adapter.connectSidebar();
    await settled();

    browser.tabVisibility.use(h1);
    await settled();

    expect(sidebar.posted.at(-1)).toMatchObject({ type: "sidebarState", state: { activeSpaceId: home.id } });
  });

  it("leaves the active Space for a tab outside every Space", async () => {
    const { browser, core, work } = await threeSpaces();
    // about:blank, so adoption (ARC-21) leaves the tab in the default container.
    const outside = browser.tabs.add("about:blank", "firefox-default").id;

    browser.tabVisibility.use(outside);
    await settled();

    expect(core.spaces.active()?.id).toBe(work.id);
  });

  it("does not switch again when the core's own switch focuses a tab of the new Space", async () => {
    const { browser, core, home, h1 } = await threeSpaces();
    const switchTo = vi.spyOn(core.spaces, "switchTo");

    await core.spaces.switchTo(home.id);
    await settled();

    expect(switchTo).toHaveBeenCalledTimes(1);
    expect(core.spaces.active()?.id).toBe(home.id);
    expect(browser.tabs.focused).toBe(h1);
  });

  it("follows the user's switch, not a tab that was selected before it", async () => {
    const { browser, core, club, h1 } = await threeSpaces();

    // Firefox selects a Home tab, and the user switches to Club before the core has handled it.
    browser.tabVisibility.use(h1);
    const switching = core.spaces.switchTo(club.id);
    await switching;
    await settled();

    expect(core.spaces.active()?.id).toBe(club.id);
  });
});
