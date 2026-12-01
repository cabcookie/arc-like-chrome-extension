import { describe, expect, it } from "vitest";
import { startCore } from "../../../src/core/core";
import type { LinkClick } from "../../../src/core/split-pair/adapter";
import { FakeAdapter, FakeBrowser } from "../fake-browser";

// ARC-87: Firefox suspends an idle background script (an event page) and
// starts it again on the next event. The split pairs live in storage.session,
// so a core that starts again while Firefox runs on knows them; a restart of
// Firefox ends them.
const AREA = { left: 0, top: 25, width: 1440, height: 875 };

async function started(browser: FakeBrowser) {
  const adapter = new FakeAdapter(browser);
  const core = await startCore(adapter);
  const containerId = core.spaces.active()!.containerId;
  const click = (url: string, windowId: number): LinkClick => ({
    url,
    area: AREA,
    tab: { id: 1, windowId, containerId, private: false },
  });
  return { adapter, split: browser.splitPairs, click };
}

/** A browser with the flag on and one pair: the clicked window 7 and the new window 100. */
async function withPair() {
  const browser = new FakeBrowser();
  const first = await started(browser);
  await first.adapter.send({ type: "setExperimental", on: true });
  await first.split.click(first.click("https://example.com/b", 7));
  expect(first.split.windows.map((w) => w.id)).toEqual([100]);
  return browser;
}

describe("split pairs after the background script starts again", () => {
  it("opens the link in the pair's other window, as before the stop", async () => {
    const browser = await withPair();

    browser.stopCore();
    const { split, click } = await started(browser);
    await split.click(click("https://example.com/c", 7));
    await split.click(click("https://example.com/d", 100));

    expect(split.windows.map((w) => w.id)).toEqual([100]);
    expect(split.tabs.map((t) => [t.windowId, t.url])).toEqual([
      [100, "https://example.com/c"],
      [7, "https://example.com/d"],
    ]);
  });

  it("drops a pair whose window closed while the background script was stopped", async () => {
    const browser = await withPair();

    browser.stopCore();
    browser.splitPairs.closeWindow(100);
    const { split, click } = await started(browser);
    await split.click(click("https://example.com/c", 7));

    expect(split.windows.map((w) => w.id)).toEqual([100, 101]);
    expect(split.tabs).toEqual([]);
  });

  it("ends every pair when Firefox restarts", async () => {
    const browser = await withPair();

    browser.restart();
    const { split, click } = await started(browser);
    await split.click(click("https://example.com/c", 7));

    expect(split.windows.map((w) => w.id)).toEqual([100, 101]);
    expect(split.tabs).toEqual([]);
  });
});
