import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { startCore } from "../../src/core/core";
import { FakeAdapter, FakeBrowser } from "./fake-browser";

// ARC-81: without the `alarms` permission, the clean-up of temporary tabs
// runs when the core starts and on the tab events the core already hears
// (a tab activated, a tab created), at most once a minute.

const NOW = Date.UTC(2026, 11, 1, 12);
const MINUTE = 60 * 1000;
const DAY = 24 * 60 * MINUTE;

beforeEach(() => vi.useFakeTimers({ toFake: ["Date"], now: NOW }));
afterEach(() => vi.useRealTimers());

/** Lets the checks that the events started finish. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

/**
 * A started core with the experimental switch on, 30 days after its clean-up
 * took effect, and a way to open old tabs in its active Space.
 */
async function triggerCore(browser = new FakeBrowser()) {
  const adapter = new FakeAdapter(browser);
  const core = await startCore(adapter);
  await adapter.send({ type: "setExperimental", on: true });
  vi.setSystemTime(NOW + 30 * DAY);
  const space = core.spaces.active()!;
  const { tabList, tabVisibility } = browser;
  const oldTab = () => {
    const { id } = tabList.add(`https://example.com/${tabList.open.size}`, space.containerId);
    tabVisibility.setLastAccessed(id, Date.now() - 8 * DAY);
    return id;
  };
  const open = (id: number) => tabList.open.has(id);
  const later = (ms: number) => vi.setSystemTime(Date.now() + ms);
  // A check now, so the old tabs a test opens within the next minute close only on the test's own event.
  tabList.add("https://example.com/now", space.containerId);
  await settle();
  return { adapter, core, browser, space, oldTab, open, later };
}

describe("when the clean-up runs", () => {
  it("runs when the core starts", async () => {
    const { browser, oldTab, open } = await triggerCore();
    browser.reloadExtension();
    const old = oldTab();

    await startCore(new FakeAdapter(browser));
    await settle();

    expect(open(old)).toBe(false);
  });

  it("runs when a tab becomes active", async () => {
    const { browser, oldTab, open, later } = await triggerCore();
    const old = oldTab();
    const other = browser.tabList.add("https://example.com/other", undefined).id;
    later(MINUTE);

    browser.tabList.activate(other);
    await settle();

    expect(open(old)).toBe(false);
  });

  it("runs when a tab is created", async () => {
    const { browser, space, oldTab, open, later } = await triggerCore();
    const old = oldTab();
    later(MINUTE);

    browser.tabList.add("https://example.com/new", space.containerId);
    await settle();

    expect(open(old)).toBe(false);
  });

  it("runs when a tab finishes loading", async () => {
    const { browser, space, oldTab, open, later } = await triggerCore();
    const old = oldTab();
    const loading = browser.tabList.add("https://example.com/loading", space.containerId).id;
    later(MINUTE);

    browser.tabList.finishLoading(loading);
    await settle();

    expect(open(old)).toBe(false);
  });

  it.each([
    ["the period changes", { type: "setCleanUpPeriod", period: "24h" }],
    ["the experimental switch changes", { type: "setExperimental", on: false }],
  ])("runs when %s", async (_, message) => {
    const { adapter, core, later } = await triggerCore();
    const run = vi.spyOn(core.cleanUp, "run");
    later(MINUTE);

    await adapter.send(message);
    await settle();

    expect(run).toHaveBeenCalledTimes(1);
  });

  it("runs at most once a minute", async () => {
    const { browser, space, oldTab, open, later } = await triggerCore();
    later(MINUTE);
    browser.tabList.add("https://example.com/first", space.containerId);
    await settle();
    const old = oldTab();

    later(MINUTE - 1);
    browser.tabList.add("https://example.com/second", space.containerId);
    await settle();
    expect(open(old)).toBe(true);

    later(1);
    browser.tabList.add("https://example.com/third", space.containerId);
    await settle();
    expect(open(old)).toBe(false);
  });
});
