import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { startCore } from "../../src/core/core";
import { FakeAdapter } from "./fake-browser";

// ARC-81 (requirement 11): a temporary tab in a Space that has not been used
// for the clean-up period closes; a bound tab, the active tab of any window,
// an audible tab and a tab outside every Space never do.

const NOW = Date.UTC(2026, 11, 1, 12);
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

beforeEach(() => vi.useFakeTimers({ toFake: ["Date"], now: NOW }));
afterEach(() => vi.useRealTimers());

/**
 * A core with the experimental switch on and two Spaces, Work (active) and
 * Home, whose clean-up took effect 30 days ago with the given period.
 */
async function cleanUpCore(period = "7d") {
  vi.setSystemTime(NOW - 30 * DAY);
  const adapter = new FakeAdapter();
  const core = await startCore(adapter);
  await adapter.send({ type: "setExperimental", on: true });
  await adapter.send({ type: "setCleanUpPeriod", period });
  vi.setSystemTime(NOW);
  const work = core.spaces.active()!;
  const home = await core.spaces.create({ name: "Home", color: "green" });
  await core.spaces.switchTo(work.id);
  const { tabList, tabVisibility } = adapter.browser;
  /** Opens a tab in the background that was last used the given time ago. */
  const tab = (containerId: string | undefined, unusedFor: number, windowId = 1) => {
    const { id } = tabList.add(`https://example.com/${tabList.open.size}`, containerId, "A page", windowId);
    tabVisibility.setLastAccessed(id, NOW - unusedFor);
    return id;
  };
  const open = (id: number) => tabList.open.has(id);
  return { adapter, core, work, home, tab, open, browser: adapter.browser };
}

describe("the clean-up of temporary tabs", () => {
  it("closes a temporary tab in any Space that has not been used for longer than 7 days", async () => {
    const { core, work, home, tab, open } = await cleanUpCore();
    const oldWork = tab(work.containerId, 8 * DAY);
    const oldHome = tab(home.containerId, 8 * DAY);
    const recent = tab(work.containerId, 1 * DAY);

    await core.cleanUp.run();

    expect(open(oldWork)).toBe(false);
    expect(open(oldHome)).toBe(false);
    expect(open(recent)).toBe(true);
  });

  it("never closes a bound tab, and leaves its pinned entry in the bookmarks", async () => {
    const { core, work, open, browser } = await cleanUpCore();
    const bound = browser.tabs.add("https://example.com/pinned", work.containerId).id;
    const { entryId } = await core.pinned.pinTab(bound);
    browser.tabVisibility.setLastAccessed(bound, NOW - 30 * DAY);

    await core.cleanUp.run();

    expect(open(bound)).toBe(true);
    expect(browser.nodes.has(entryId)).toBe(true);
  });

  it("never closes the active tab of any window", async () => {
    const { core, work, home, tab, open, browser } = await cleanUpCore();
    const first = tab(work.containerId, 30 * DAY, 1);
    const second = tab(home.containerId, 30 * DAY, 2);
    browser.tabList.activate(first);
    browser.tabList.activate(second);
    browser.tabVisibility.setLastAccessed(first, NOW - 30 * DAY);
    browser.tabVisibility.setLastAccessed(second, NOW - 30 * DAY);

    await core.cleanUp.run();

    expect(open(first)).toBe(true);
    expect(open(second)).toBe(true);
  });

  it("never closes an audible tab", async () => {
    const { core, work, tab, open, browser } = await cleanUpCore();
    const playing = tab(work.containerId, 30 * DAY);
    browser.tabVisibility.audible.add(playing);

    await core.cleanUp.run();

    expect(open(playing)).toBe(true);
  });

  it("never closes a tab the user pinned with Firefox's own pinning", async () => {
    const { core, work, tab, open, browser } = await cleanUpCore();
    const nativePinned = tab(work.containerId, 30 * DAY);
    browser.tabVisibility.nativePinned.add(nativePinned);

    await core.cleanUp.run();

    expect(open(nativePinned)).toBe(true);
  });

  it("never closes a tab outside every Space", async () => {
    const { adapter, core, tab, open } = await cleanUpCore();
    // Adoption would move a page that opens outside every Space into the active one.
    await adapter.send({ type: "setAdoption", on: false });
    const outside = tab(undefined, 30 * DAY);
    const otherContainer = tab("firefox-container-99", 30 * DAY);

    await core.cleanUp.run();

    expect(open(outside)).toBe(true);
    expect(open(otherContainer)).toBe(true);
  });

  it.each([
    ["12h", 12 * HOUR],
    ["24h", 24 * HOUR],
    ["7d", 7 * DAY],
  ])("with %s, keeps a tab unused for exactly the period and closes one unused a millisecond longer", async (period, length) => {
    const { core, work, tab, open } = await cleanUpCore(period);
    const exactly = tab(work.containerId, length);
    const longer = tab(work.containerId, length + 1);

    await core.cleanUp.run();

    expect(open(exactly)).toBe(true);
    expect(open(longer)).toBe(false);
  });

  it("closes nothing when the period is off", async () => {
    const { adapter, core, work, tab, open } = await cleanUpCore();
    await adapter.send({ type: "setCleanUpPeriod", period: "off" });
    const old = tab(work.containerId, 365 * DAY);

    await core.cleanUp.run();

    expect(open(old)).toBe(true);
  });

  it("closes nothing while the experimental switch is off", async () => {
    const { adapter, core, work, tab, open } = await cleanUpCore();
    await adapter.send({ type: "setExperimental", on: false });
    const old = tab(work.containerId, 365 * DAY);

    await core.cleanUp.run();

    expect(open(old)).toBe(true);
  });
});
