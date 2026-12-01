import { describe, expect, it } from "vitest";
import { startCore } from "../../src/core/core";
import { FakeAdapter } from "./fake-browser";

// ARC-97: the core tells the options page whether any Space's list of visited
// pages holds a page, and reports it to the open option pages when it changes.

async function started() {
  const adapter = new FakeAdapter();
  const core = await startCore(adapter);
  await adapter.send({ type: "setExperimental", on: true });
  return { adapter, core, work: core.spaces.active()! };
}

describe("the core's answer whether any visited page is held", () => {
  it("answers held: false while every list is empty, and held: true once a page is recorded", async () => {
    const { adapter, work } = await started();
    await expect(adapter.send({ type: "visitedPagesHeld" })).resolves.toEqual({ held: false });

    adapter.browser.visits.load({ containerId: work.containerId, url: "https://example.com/a" });

    await expect(adapter.send({ type: "visitedPagesHeld" })).resolves.toEqual({ held: true });
  });

  it("reports a change to every open options page, and to none that closed", async () => {
    const { adapter, work } = await started();
    const open = adapter.connectOptions();
    const closed = adapter.connectOptions();
    closed.disconnect();

    adapter.browser.visits.load({ containerId: work.containerId, url: "https://example.com/a" });
    adapter.browser.visits.load({ containerId: work.containerId, url: "https://example.com/b" });
    await adapter.send({ type: "forgetVisitedPages" });

    expect(open.posted).toEqual([
      { type: "visitedPagesChanged", held: true },
      { type: "visitedPagesChanged", held: false },
    ]);
    expect(closed.posted).toEqual([]);
  });

  it("sends the report to option pages only, not to the sidebar", async () => {
    const { adapter, work } = await started();
    const sidebar = adapter.connectSidebar();

    adapter.browser.visits.load({ containerId: work.containerId, url: "https://example.com/a" });

    expect(sidebar.posted).not.toContainEqual(expect.objectContaining({ type: "visitedPagesChanged" }));
  });
});
