import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { startCore } from "../../src/core/core";
import { FakeAdapter, FakeBrowser } from "./fake-browser";

// ARC-81: the period after which an unused temporary tab closes is one core
// setting, 12 hours, 24 hours, 7 days or off, kept in its own storage.local key.
const NOW = Date.UTC(2026, 11, 1, 12);

beforeEach(() => vi.useFakeTimers({ toFake: ["Date"], now: NOW }));
afterEach(() => vi.useRealTimers());

describe("the clean-up period", () => {
  it("is 7 days after install", async () => {
    const adapter = new FakeAdapter();
    await startCore(adapter);

    await expect(adapter.send({ type: "cleanUpPeriod" })).resolves.toEqual({ period: "7d" });
  });

  it.each(["12h", "24h", "7d", "off"])("is set to %s and stored in its own key", async (period) => {
    const adapter = new FakeAdapter();
    await startCore(adapter);

    await adapter.send({ type: "setCleanUpPeriod", period });

    await expect(adapter.send({ type: "cleanUpPeriod" })).resolves.toEqual({ period });
    expect(adapter.browser.storage.get("cleanUp")).toEqual({ version: 1, period, effectiveSince: NOW });
  });

  it("is kept when the core starts again", async () => {
    const browser = new FakeBrowser();
    const first = new FakeAdapter(browser);
    await startCore(first);
    await first.send({ type: "setCleanUpPeriod", period: "12h" });
    browser.reloadExtension();

    const again = new FakeAdapter(browser);
    await startCore(again);

    await expect(again.send({ type: "cleanUpPeriod" })).resolves.toEqual({ period: "12h" });
  });

  it("falls back to 7 days when the stored value is unreadable", async () => {
    const adapter = new FakeAdapter();
    adapter.browser.storage.set("cleanUp", { version: 1, period: "1h" });
    await startCore(adapter);

    await expect(adapter.send({ type: "cleanUpPeriod" })).resolves.toEqual({ period: "7d" });
  });

  it("leaves a setCleanUpPeriod message with a period it does not know unanswered", () => {
    const adapter = new FakeAdapter();
    void startCore(adapter);

    expect(adapter.send({ type: "setCleanUpPeriod", period: "3d" })).toBeUndefined();
  });

  it("does not touch the other settings' key", async () => {
    const adapter = new FakeAdapter();
    await startCore(adapter);
    const settings = adapter.browser.storage.get("settings");

    await adapter.send({ type: "setCleanUpPeriod", period: "off" });

    expect(adapter.browser.storage.get("settings")).toEqual(settings);
  });
});
