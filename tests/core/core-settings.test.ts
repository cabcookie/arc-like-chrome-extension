import { describe, expect, it } from "vitest";
import { startCore } from "../../src/core/core";
import { FakeAdapter } from "./fake-browser";

const settled = () => new Promise((done) => setTimeout(done, 0));

// ARC-60: the options page reads and changes the adoption setting through the core.
describe("the core's adoption setting", () => {
  it("answers the options page with the setting, on after install", async () => {
    const adapter = new FakeAdapter();
    await startCore(adapter);

    await expect(adapter.send({ type: "adoptionSetting" })).resolves.toEqual({ on: true });
  });

  it("turns adoption off at once: a new tab in the default container is left alone", async () => {
    const adapter = new FakeAdapter();
    await startCore(adapter);

    await adapter.send({ type: "setAdoption", on: false });
    const tab = adapter.browser.tabList.add("about:newtab", undefined);
    await settled();

    expect([...adapter.browser.tabList.open.values()]).toEqual([
      expect.objectContaining({ id: tab.id, containerId: undefined }),
    ]);
    await expect(adapter.send({ type: "adoptionSetting" })).resolves.toEqual({ on: false });
    expect(adapter.browser.storage.get("settings")).toEqual({ version: 1, adoptTabs: false });
  });

  it("turns adoption on again at once", async () => {
    const adapter = new FakeAdapter();
    const core = await startCore(adapter);
    const work = core.spaces.active()!;
    await adapter.send({ type: "setAdoption", on: false });

    await adapter.send({ type: "setAdoption", on: true });
    adapter.browser.tabList.add("https://example.com/", undefined);
    await settled();

    expect([...adapter.browser.tabList.open.values()]).toEqual([
      expect.objectContaining({ url: "https://example.com/", containerId: work.containerId }),
    ]);
  });

  it("leaves a setAdoption message whose value is no boolean unanswered", () => {
    const adapter = new FakeAdapter();
    void startCore(adapter);

    expect(adapter.send({ type: "setAdoption", on: "no" })).toBeUndefined();
  });
});
