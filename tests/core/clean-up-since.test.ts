import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { startCore } from "../../src/core/core";
import { FakeAdapter, FakeBrowser } from "./fake-browser";

// ARC-81 (design proposal part 5, ARC-78): a tab's period never counts from
// before the clean-up took effect, so nothing closes a heap of tabs at once.
// It takes effect at the first start of the version that brings it, when the
// experimental switch turns on, and when the period is turned on or shortened;
// a tab counts as used at the later of its last use and that moment.

const NOW = Date.UTC(2026, 11, 1, 12);
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

beforeEach(() => vi.useFakeTimers({ toFake: ["Date"], now: NOW }));
afterEach(() => vi.useRealTimers());

const at = (time: number) => vi.setSystemTime(time);

/** A browser whose experimental switch an earlier version turned on, before the clean-up existed. */
function browserFromEarlierVersion() {
  const browser = new FakeBrowser();
  browser.storage.set("experimental", { version: 1, on: true });
  return browser;
}

/** Opens a tab in the active Space that was last used long before the clean-up existed. */
function ancientTab(browser: FakeBrowser, containerId: string) {
  const { id } = browser.tabList.add(`https://example.com/${browser.tabList.open.size}`, containerId);
  browser.tabVisibility.setLastAccessed(id, NOW - 365 * DAY);
  return id;
}

describe("when the clean-up takes effect", () => {
  it("counts from the first start of the version that brings it, and stores that moment", async () => {
    const browser = browserFromEarlierVersion();
    const adapter = new FakeAdapter(browser);
    const core = await startCore(adapter);
    const old = ancientTab(browser, core.spaces.active()!.containerId);

    await core.cleanUp.run();
    expect(browser.tabList.open.has(old)).toBe(true);
    expect(browser.storage.get("cleanUp")).toEqual({ version: 1, period: "7d", effectiveSince: NOW });

    at(NOW + 7 * DAY);
    await core.cleanUp.run();
    expect(browser.tabList.open.has(old)).toBe(true);

    at(NOW + 7 * DAY + 1);
    await core.cleanUp.run();
    expect(browser.tabList.open.has(old)).toBe(false);
  });

  it("keeps that moment when the core starts again", async () => {
    const browser = browserFromEarlierVersion();
    const first = await startCore(new FakeAdapter(browser));
    const containerId = first.spaces.active()!.containerId;
    browser.reloadExtension();
    at(NOW + 8 * DAY);
    const old = ancientTab(browser, containerId);

    const again = await startCore(new FakeAdapter(browser));
    await again.cleanUp.run();

    expect(browser.tabList.open.has(old)).toBe(false);
  });

  it("starts anew when the experimental switch turns on", async () => {
    const adapter = new FakeAdapter();
    const core = await startCore(adapter);
    const old = ancientTab(adapter.browser, core.spaces.active()!.containerId);
    at(NOW + 30 * DAY);

    await adapter.send({ type: "setExperimental", on: true });
    await core.cleanUp.run();
    expect(adapter.browser.tabList.open.has(old)).toBe(true);

    at(NOW + 37 * DAY + 1);
    await core.cleanUp.run();
    expect(adapter.browser.tabList.open.has(old)).toBe(false);
  });

  it.each([
    ["off", "7d"],
    ["7d", "24h"],
    ["24h", "12h"],
  ])("starts anew when the period goes from %s to %s", async (from, to) => {
    const browser = browserFromEarlierVersion();
    const adapter = new FakeAdapter(browser);
    const core = await startCore(adapter);
    await adapter.send({ type: "setCleanUpPeriod", period: from });
    const old = ancientTab(browser, core.spaces.active()!.containerId);
    at(NOW + 30 * DAY);

    await adapter.send({ type: "setCleanUpPeriod", period: to });
    await core.cleanUp.run();

    expect(browser.tabList.open.has(old)).toBe(true);
    expect(browser.storage.get("cleanUp")).toEqual({ version: 1, period: to, effectiveSince: NOW + 30 * DAY });
  });

  it("keeps counting from the earlier moment when the period gets longer", async () => {
    const browser = browserFromEarlierVersion();
    const adapter = new FakeAdapter(browser);
    const core = await startCore(adapter);
    await adapter.send({ type: "setCleanUpPeriod", period: "12h" });
    const old = ancientTab(browser, core.spaces.active()!.containerId);
    at(NOW + 30 * DAY);

    await adapter.send({ type: "setCleanUpPeriod", period: "7d" });
    await core.cleanUp.run();

    expect(browser.tabList.open.has(old)).toBe(false);
  });
});
