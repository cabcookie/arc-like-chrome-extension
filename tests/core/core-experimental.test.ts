import { describe, expect, it } from "vitest";
import { startCore } from "../../src/core/core";
import { EXPERIMENTAL_FEATURES } from "../../src/core/experimental/features";
import { FakeAdapter, FakeBrowser, reportsTo } from "./fake-browser";

// ARC-80: the options page reads and changes the "Experimental features"
// switch through the core, and the sidebar hears the change over its port.
describe("the core's experimental features switch", () => {
  it("answers that the switch is off after install", async () => {
    const adapter = new FakeAdapter();
    await startCore(adapter);

    await expect(adapter.send({ type: "experimentalSetting" })).resolves.toEqual({ on: false });
  });

  it("turns the switch on at once, and the core's flags with it", async () => {
    const adapter = new FakeAdapter();
    const core = await startCore(adapter);

    await adapter.send({ type: "setExperimental", on: true });

    await expect(adapter.send({ type: "experimentalSetting" })).resolves.toEqual({ on: true });
    expect(core.experimental.switchedOn()).toBe(true);
    expect(adapter.browser.storage.get("experimental")).toEqual({ version: 1, on: true });
  });

  it("keeps the switch when the core starts again", async () => {
    const browser = new FakeBrowser();
    const first = new FakeAdapter(browser);
    await startCore(first);
    await first.send({ type: "setExperimental", on: true });
    browser.reloadExtension();

    const again = new FakeAdapter(browser);
    await startCore(again);

    await expect(again.send({ type: "experimentalSetting" })).resolves.toEqual({ on: true });
  });

  it("leaves a setExperimental message whose value is no boolean unanswered", () => {
    const adapter = new FakeAdapter();
    void startCore(adapter);

    expect(adapter.send({ type: "setExperimental", on: "yes" })).toBeUndefined();
  });

  it("lists the experimental features with their descriptions", async () => {
    const adapter = new FakeAdapter();
    await startCore(adapter);

    await expect(adapter.send({ type: "experimentalFeatures" })).resolves.toEqual(EXPERIMENTAL_FEATURES);
  });

  it("tells an open sidebar when the switch changes", async () => {
    const adapter = new FakeAdapter();
    await startCore(adapter);
    const sidebar = adapter.connectSidebar();

    await adapter.send({ type: "setExperimental", on: true });
    await adapter.send({ type: "setExperimental", on: false });

    expect(reportsTo(sidebar)).toEqual([
      { type: "experimentalChanged", on: true },
      { type: "experimentalChanged", on: false },
    ]);
  });
});
