import { afterEach, describe, expect, it, vi } from "vitest";
import { FakeAdapter } from "./fake-browser";
import { visitsStarted } from "./visits-started";

// ARC-101: Firefox can deliver a tab's favicon after the page finished
// loading. The visit's row then gets that icon, as long as the tab still shows
// the same address in the same Space.
const ICON = "data:image/png;base64,SUNPTg==";
const OTHER = "data:image/png;base64,T1RIRVI=";
const LARGE = `data:image/png;base64,${"A".repeat(9000)}`;
const SCALED = "data:image/png;base64,U0NBTEVE";
const URL_A = "https://example.com/a";

afterEach(() => vi.useRealTimers());

describe("a favicon that arrives after the visit was recorded", () => {
  it("is stored for the visit's row, which keeps its place and time", async () => {
    const { adapter, visits, visited, work, clock } = await visitsStarted();
    visits.load({ tabId: 3, containerId: work.containerId, url: URL_A, title: "A" });
    visits.load({ tabId: 4, containerId: work.containerId, url: "https://example.com/b", title: "B" });
    clock.now = 9_000;

    visits.favicon({ tabId: 3, containerId: work.containerId, url: URL_A, favIconUrl: ICON });
    await visited.written();

    expect(visited.list(work.id)).toEqual([
      { url: "https://example.com/b", title: "B", time: 1_000 },
      { url: URL_A, title: "A", time: 1_000, favIconUrl: ICON },
    ]);
    expect(adapter.browser.storage.get(`visited:${work.id}`)).toEqual({
      version: 1,
      pages: [
        [URL_A, "A", 1_000, 0],
        ["https://example.com/b", "B", 1_000],
      ],
      icons: [ICON],
    });
  });

  it("is ignored for an address the Space has no row for, or a tab in another Space", async () => {
    const { visits, visited, work, home } = await visitsStarted();
    visits.load({ containerId: work.containerId, url: URL_A, title: "A" });

    visits.favicon({ containerId: work.containerId, url: "https://example.com/elsewhere", favIconUrl: ICON });
    visits.favicon({ containerId: home.containerId, url: URL_A, favIconUrl: ICON });
    await visited.written();

    expect(visited.list(work.id)).toEqual([{ url: URL_A, title: "A", time: 1_000 }]);
    expect(visited.list(home.id)).toEqual([]);
  });

  it("records no visit: nothing in a private window, outside every Space, or while the command bar is off", async () => {
    let recording = true;
    const { visits, visited, work } = await visitsStarted({ options: { recording: () => recording } });
    visits.load({ containerId: work.containerId, url: URL_A, title: "A" });

    visits.favicon({ containerId: work.containerId, url: URL_A, favIconUrl: ICON, private: true });
    visits.favicon({ containerId: undefined, url: URL_A, favIconUrl: ICON });
    recording = false;
    visits.favicon({ containerId: work.containerId, url: URL_A, favIconUrl: ICON });
    await visited.written();

    expect(visited.list(work.id)).toEqual([{ url: URL_A, title: "A", time: 1_000 }]);
  });

  it("keeps the row's icon when the new one is a web address the extension would have to fetch", async () => {
    const { visits, visited, work } = await visitsStarted();
    visits.load({ containerId: work.containerId, url: URL_A, title: "A", favIconUrl: ICON });

    visits.favicon({ containerId: work.containerId, url: URL_A, favIconUrl: "https://example.com/favicon.ico" });
    await visited.written();

    expect(visited.list(work.id)).toEqual([{ url: URL_A, title: "A", time: 1_000, favIconUrl: ICON }]);
  });

  it("is scaled down as a pinned tab's is when it is over the cap", async () => {
    const adapter = new FakeAdapter();
    adapter.browser.decodable.set(LARGE, SCALED);
    const { visits, visited, work } = await visitsStarted({ adapter });
    visits.load({ containerId: work.containerId, url: URL_A, title: "A" });

    visits.favicon({ containerId: work.containerId, url: URL_A, favIconUrl: LARGE });
    await visited.written();

    expect(visited.list(work.id)).toEqual([{ url: URL_A, title: "A", time: 1_000, favIconUrl: SCALED }]);
  });

  it("writes the Space's list at most once a second during a burst of favicon changes", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const { adapter, visits, visited, work } = await visitsStarted();
    visits.load({ containerId: work.containerId, url: URL_A, title: "A" });
    await visited.written();
    const set = vi.spyOn(adapter.storage, "set");

    for (let i = 0; i < 10; i++)
      visits.favicon({ containerId: work.containerId, url: URL_A, favIconUrl: i % 2 ? ICON : OTHER });
    await visited.written();
    expect(set).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(999);
    expect(set).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    await visited.written();
    expect(set).toHaveBeenCalledTimes(2);
    expect(adapter.browser.storage.get(`visited:${work.id}`)).toMatchObject({ icons: [ICON] });

    await vi.advanceTimersByTimeAsync(5_000);
    expect(set).toHaveBeenCalledTimes(2);
  });
});
