import { describe, expect, it } from "vitest";
import { FakeAdapter } from "./fake-browser";
import { visitsStarted } from "./visits-started";

// ARC-100: a visited page keeps the favicon its tab showed when the visit was
// recorded, as a small data: image, in the Space's existing "visited:" key.
const ICON = "data:image/png;base64,SUNPTg==";
const OTHER = "data:image/png;base64,T1RIRVI=";
const LARGE = `data:image/png;base64,${"A".repeat(9000)}`;
const SCALED = "data:image/png;base64,U0NBTEVE";

describe("a visited page's favicon", () => {
  it("is the data: image the tab showed when the visit was recorded", async () => {
    const { visits, visited, work, clock } = await visitsStarted();
    clock.now = 2_000;

    visits.load({ containerId: work.containerId, url: "https://example.com/a", title: "A", favIconUrl: ICON });

    expect(visited.list(work.id)).toEqual([{ url: "https://example.com/a", title: "A", time: 2_000, favIconUrl: ICON }]);
  });

  it("is left out when the tab showed none, or a web address the extension would have to fetch", async () => {
    const { visits, visited, work } = await visitsStarted();

    visits.load({ containerId: work.containerId, url: "https://example.com/a" });
    visits.load({ containerId: work.containerId, url: "https://example.com/b", favIconUrl: "https://example.com/favicon.ico" });

    for (const page of visited.list(work.id)) expect(Object.keys(page)).not.toContain("favIconUrl");
  });

  it("keeps the URL's earlier favicon when a later visit's tab shows none yet", async () => {
    const { visits, visited, work } = await visitsStarted();
    visits.load({ containerId: work.containerId, url: "https://example.com/a", favIconUrl: ICON });

    visits.load({ containerId: work.containerId, url: "https://example.com/a" });

    expect(visited.list(work.id)).toMatchObject([{ url: "https://example.com/a", favIconUrl: ICON }]);
  });

  it("is scaled down as a pinned tab's is when it is over the cap, and left out when it still does not fit", async () => {
    const adapter = new FakeAdapter();
    adapter.browser.decodable.set(LARGE, SCALED);
    const { visits, visited, work } = await visitsStarted({ adapter });

    visits.load({ containerId: work.containerId, url: "https://example.com/large", favIconUrl: LARGE });
    visits.load({ containerId: work.containerId, url: "https://example.com/broken", favIconUrl: `${LARGE}B` });
    await visited.written();

    expect(visited.list(work.id)).toMatchObject([
      { url: "https://example.com/broken" },
      { url: "https://example.com/large", favIconUrl: SCALED },
    ]);
    expect(Object.keys(visited.list(work.id)[0]!)).not.toContain("favIconUrl");
    expect(adapter.browser.scaledDown).toContainEqual({ url: LARGE, size: 32 });
  });

  it("is stored once per distinct icon in the Space's key, and survives a restart", async () => {
    const adapter = new FakeAdapter();
    const first = await visitsStarted({ adapter });
    const { containerId } = first.work;
    first.visits.load({ containerId, url: "https://example.com/a", title: "A", favIconUrl: ICON });
    first.visits.load({ containerId, url: "https://example.com/b", title: "B", favIconUrl: ICON });
    first.visits.load({ containerId, url: "https://other.example/", title: "O", favIconUrl: OTHER });
    first.visits.load({ containerId, url: "https://example.com/none", title: "N" });
    await first.visited.written();

    expect(adapter.browser.storage.get(`visited:${first.work.id}`)).toEqual({
      version: 1,
      pages: [
        ["https://example.com/a", "A", 1_000, 0],
        ["https://example.com/b", "B", 1_000, 0],
        ["https://other.example/", "O", 1_000, 1],
        ["https://example.com/none", "N", 1_000],
      ],
      icons: [ICON, OTHER],
    });
    const again = await visitsStarted({ adapter: new FakeAdapter(adapter.browser) });
    expect(again.visited.list(first.work.id).map((page) => page.favIconUrl)).toEqual([undefined, OTHER, ICON, ICON]);
  });

  it("reads a list written before favicons were kept, and keeps its rows when it writes the list again", async () => {
    const adapter = new FakeAdapter();
    const { work } = await visitsStarted({ adapter });
    adapter.browser.storage.set(`visited:${work.id}`, {
      version: 1,
      pages: [["https://example.com/old", "Old", 500]],
    });

    const { visits, visited } = await visitsStarted({ adapter: new FakeAdapter(adapter.browser) });
    expect(visited.list(work.id)).toEqual([{ url: "https://example.com/old", title: "Old", time: 500 }]);
    visits.load({ containerId: work.containerId, url: "https://example.com/new", title: "New", favIconUrl: ICON });
    await visited.written();

    expect(adapter.browser.storage.get(`visited:${work.id}`)).toEqual({
      version: 1,
      pages: [
        ["https://example.com/old", "Old", 500],
        ["https://example.com/new", "New", 1_000, 0],
      ],
      icons: [ICON],
    });
  });
});
