import { describe, expect, it } from "vitest";
import { startCore } from "../../../src/core/core";
import type { LinkClick } from "../../../src/core/split-pair/adapter";
import { FakeAdapter } from "../fake-browser";

// ARC-85: Option+click on a link opens it in a second window of the Space,
// tiled beside the first, while the experimental flag is on.
const AREA = { left: 0, top: 25, width: 1440, height: 875 };
const LEFT = { left: 0, top: 25, width: 720, height: 875 };
const RIGHT = { left: 720, top: 25, width: 720, height: 875 };

async function startedWith({ flag }: { flag: boolean }) {
  const adapter = new FakeAdapter();
  const core = await startCore(adapter);
  if (flag) await adapter.send({ type: "setExperimental", on: true });
  const space = core.spaces.active()!;
  const click = (url: string, windowId: number, containerId = space.containerId): LinkClick => ({
    url,
    area: AREA,
    tab: { id: 1, windowId, containerId, private: false },
  });
  return { adapter, core, space, split: adapter.browser.splitPairs, click };
}

describe("the split pair's click watch", () => {
  it("does not watch for clicks while the flag is off", async () => {
    const { split } = await startedWith({ flag: false });

    expect(split.watching).toBe(false);
  });

  it("watches for clicks once the flag is on, and stops when it is off again", async () => {
    const { adapter, split } = await startedWith({ flag: true });
    expect(split.watching).toBe(true);

    await adapter.send({ type: "setExperimental", on: false });

    expect(split.watching).toBe(false);
  });

  it("watches at start when the flag was left on", async () => {
    const adapter = new FakeAdapter();
    adapter.browser.storage.set("experimental", { version: 1, on: true });
    await startCore(adapter);

    expect(adapter.browser.splitPairs.watching).toBe(true);
  });

  it("starts the core even when the browser refuses the click watch", async () => {
    const adapter = new FakeAdapter();
    adapter.browser.storage.set("experimental", { version: 1, on: true });
    adapter.browser.splitPairs.watchClicks = () => Promise.reject(new Error("refused"));

    await expect(startCore(adapter)).resolves.toBeDefined();
  });
});

describe("Option+click on a link", () => {
  it("opens the link in a second window in the Space's container, tiled beside the first", async () => {
    const { split, space, click } = await startedWith({ flag: true });

    await split.click(click("https://example.com/b", 7));

    expect(split.windows).toEqual([{ id: 100, url: "https://example.com/b", containerId: space.containerId, bounds: RIGHT }]);
    expect(split.placed).toEqual([{ windowId: 7, bounds: LEFT }]);
  });

  it("opens the link in the container of the clicked tab's Space, when that is not the active Space", async () => {
    const { core, split, space, click } = await startedWith({ flag: true });
    const other = await core.spaces.create({ name: "Work", color: "green" });
    await core.spaces.switchTo(other.id);

    await split.click(click("https://example.com/b", 7, space.containerId));

    expect(split.windows[0]!.containerId).toBe(space.containerId);
  });

  it("opens the link in the active Space's container when the clicked tab is in no Space", async () => {
    const { split, space, click } = await startedWith({ flag: true });

    await split.click(click("https://example.com/b", 7, "firefox-default"));

    expect(split.windows[0]!.containerId).toBe(space.containerId);
  });

  it("opens nothing for a click in a private window", async () => {
    const { split, click } = await startedWith({ flag: true });
    const inPrivate = click("https://example.com/b", 7, "firefox-private");

    await split.click({ ...inPrivate, tab: { ...inPrivate.tab, private: true } });

    expect(split.windows).toEqual([]);
    expect(split.tabs).toEqual([]);
    expect(split.placed).toEqual([]);
  });

  it("opens nothing while the flag is off", async () => {
    const { split, click } = await startedWith({ flag: false });

    await split.click(click("https://example.com/b", 7));

    expect(split.windows).toEqual([]);
    expect(split.placed).toEqual([]);
  });

  it("opens the link in the pair's other window when the window already belongs to a pair", async () => {
    const { split, space, click } = await startedWith({ flag: true });
    await split.click(click("https://example.com/b", 7));
    split.placed = [];

    await split.click(click("https://example.com/c", 7));
    await split.click(click("https://example.com/d", 100));

    expect(split.windows).toHaveLength(1);
    expect(split.tabs).toEqual([
      { windowId: 100, url: "https://example.com/c", containerId: space.containerId },
      { windowId: 7, url: "https://example.com/d", containerId: space.containerId },
    ]);
    expect(split.placed).toEqual([
      { windowId: 7, bounds: LEFT },
      { windowId: 100, bounds: RIGHT },
      { windowId: 7, bounds: LEFT },
      { windowId: 100, bounds: RIGHT },
    ]);
  });

  it("starts a new pair once a window of the old pair closed", async () => {
    const { split, click } = await startedWith({ flag: true });
    await split.click(click("https://example.com/b", 7));

    split.closeWindow(100);
    await split.click(click("https://example.com/c", 7));

    expect(split.windows.map((w) => w.id)).toEqual([100, 101]);
    expect(split.tabs).toEqual([]);
  });

  it("still opens the second window where the browser cannot place windows", async () => {
    const { split, click } = await startedWith({ flag: true });
    split.placeRefuses = true;

    await split.click(click("https://example.com/b", 7));

    expect(split.windows).toHaveLength(1);
  });
});
