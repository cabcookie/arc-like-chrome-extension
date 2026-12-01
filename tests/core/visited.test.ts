import { describe, expect, it } from "vitest";
import { FakeAdapter } from "./fake-browser";
import { visitsStarted } from "./visits-started";

describe("the visited pages of a Space", () => {
  it("records the URL, title and time of a page a tab in the Space's container finished loading", async () => {
    const { visits, visited, work, home, clock } = await visitsStarted();
    clock.now = 5_000;

    visits.load({ containerId: work.containerId, url: "https://example.com/a", title: "Page A" });

    expect(visited.list(work.id)).toEqual([{ url: "https://example.com/a", title: "Page A", time: 5_000 }]);
    expect(visited.list(home.id)).toEqual([]);
  });

  it("keeps one row per URL: a later visit updates its title and time", async () => {
    const { visits, visited, work, clock } = await visitsStarted();
    visits.load({ containerId: work.containerId, url: "https://example.com/a", title: "Old" });
    clock.now = 2_000;
    visits.load({ containerId: work.containerId, url: "https://example.com/b", title: "B" });
    clock.now = 3_000;
    visits.load({ containerId: work.containerId, url: "https://example.com/a", title: "New" });

    expect(visited.list(work.id)).toEqual([
      { url: "https://example.com/a", title: "New", time: 3_000 },
      { url: "https://example.com/b", title: "B", time: 2_000 },
    ]);
  });

  it("records nothing for a tab outside every Space, in a private window, or on a page that is not http or https", async () => {
    const { visits, visited, work, home } = await visitsStarted();

    visits.load({ containerId: undefined, url: "https://example.com/default" });
    visits.load({ containerId: "firefox-container-99", url: "https://example.com/other" });
    visits.load({ containerId: work.containerId, url: "https://example.com/private", private: true });
    visits.load({ containerId: work.containerId, url: "about:newtab" });
    visits.load({ containerId: work.containerId, url: "moz-extension://abc/page.html" });
    visits.load({ containerId: work.containerId, url: "file:///home/user/a.html" });

    expect(visited.list(work.id)).toEqual([]);
    expect(visited.list(home.id)).toEqual([]);
  });

  it("records http pages as well as https pages", async () => {
    const { visits, visited, work } = await visitsStarted();

    visits.load({ containerId: work.containerId, url: "http://127.0.0.1:8080/", title: "Local" });

    expect(visited.list(work.id).map((p) => p.url)).toEqual(["http://127.0.0.1:8080/"]);
  });

  it("never records the name a pinned tab shows as a page's title (ARC-76)", async () => {
    const shown = new Map([[7, "My pinned name"]]);
    const { visits, visited, work } = await visitsStarted({ options: { shownName: (tabId) => shown.get(tabId) } });
    visits.load({ tabId: 7, containerId: work.containerId, url: "https://example.com/", title: "Example" });

    visits.load({ tabId: 7, containerId: work.containerId, url: "https://example.com/", title: "My pinned name" });
    visits.load({ tabId: 7, containerId: work.containerId, url: "https://example.com/new", title: "My pinned name" });

    expect(visited.list(work.id).map((p) => p.title)).toEqual(["", "Example"]);
  });

  it("takes the page's own title the core knows for a tab that shows a pinned tab's name", async () => {
    const { visits, visited, work } = await visitsStarted({
      options: { shownName: () => "My pinned name", ownTitle: (tabId) => (tabId === 7 ? "Own title" : undefined) },
    });

    visits.load({ tabId: 7, containerId: work.containerId, url: "https://example.com/", title: "My pinned name" });

    expect(visited.list(work.id).map((p) => p.title)).toEqual(["Own title"]);
  });

  it("forgets every Space's visited pages at once", async () => {
    const { adapter, visits, visited, work, home } = await visitsStarted();
    visits.load({ containerId: work.containerId, url: "https://example.com/a" });
    visits.load({ containerId: home.containerId, url: "https://example.com/h" });
    await visited.written();

    await visited.forgetAll();

    expect(visited.list(work.id)).toEqual([]);
    expect(visited.list(home.id)).toEqual([]);
    expect([...adapter.browser.storage.keys()].filter((key) => key.startsWith("visited"))).toEqual([]);
    visits.load({ containerId: work.containerId, url: "https://example.com/b" });
    expect(visited.list(work.id).map((p) => p.url)).toEqual(["https://example.com/b"]);
  });

  it("records only while recording is on, and keeps the stored list while it is off", async () => {
    const flag = { on: false };
    const { visits, visited, work } = await visitsStarted({ options: { recording: () => flag.on } });

    visits.load({ containerId: work.containerId, url: "https://example.com/off" });
    expect(visited.list(work.id)).toEqual([]);
    flag.on = true;
    visits.load({ containerId: work.containerId, url: "https://example.com/on" });
    flag.on = false;
    visits.load({ containerId: work.containerId, url: "https://example.com/off-again" });

    expect(visited.list(work.id).map((p) => p.url)).toEqual(["https://example.com/on"]);
  });

  it("keeps at most the cap of rows per Space and drops the oldest first", async () => {
    const { visits, visited, work, home, clock } = await visitsStarted({ options: { cap: 3 } });
    for (const n of [1, 2, 3, 4]) {
      clock.now = n * 1_000;
      visits.load({ containerId: work.containerId, url: `https://example.com/${n}` });
    }
    visits.load({ containerId: home.containerId, url: "https://example.com/home" });

    expect(visited.list(work.id).map((p) => p.url)).toEqual([
      "https://example.com/4",
      "https://example.com/3",
      "https://example.com/2",
    ]);
    expect(visited.list(home.id)).toHaveLength(1);
  });

  it("caps at 5,000 rows per Space by default", async () => {
    const { visits, visited, work } = await visitsStarted();
    for (let n = 0; n < 5_001; n++) visits.load({ containerId: work.containerId, url: `https://example.com/${n}` });

    expect(visited.list(work.id)).toHaveLength(5_000);
    expect(visited.list(work.id).at(-1)?.url).toBe("https://example.com/1");
  });

  it("keeps the list in storage.local, so it survives a restart", async () => {
    const adapter = new FakeAdapter();
    const first = await visitsStarted({ adapter });
    first.clock.now = 4_000;
    first.visits.load({ containerId: first.work.containerId, url: "https://example.com/a", title: "A" });
    await first.visited.written();

    const again = await visitsStarted({ adapter: new FakeAdapter(adapter.browser) });

    expect(again.visited.list(first.work.id)).toEqual([{ url: "https://example.com/a", title: "A", time: 4_000 }]);
  });

  it("records a visit that came before it started, once it has", async () => {
    const adapter = new FakeAdapter();
    const { Spaces } = await import("../../src/core/spaces/spaces");
    const { VisitedPages } = await import("../../src/core/visits/visited");
    const spaces = new Spaces(adapter);
    await spaces.start();
    const work = await spaces.create({ name: "Work", color: "blue" });
    const visited = new VisitedPages(adapter, spaces);

    adapter.browser.visits.load({ containerId: work.containerId, url: "https://example.com/early" });
    await visited.start();
    await visited.written();

    expect(visited.list(work.id).map((p) => p.url)).toEqual(["https://example.com/early"]);
  });

  it("deletes a Space's list with the Space", async () => {
    const { adapter, visits, visited, spaces, work, home } = await visitsStarted();
    visits.load({ containerId: work.containerId, url: "https://example.com/a" });
    visits.load({ containerId: home.containerId, url: "https://example.com/h" });
    await visited.written();
    const keys = () => [...adapter.browser.storage.keys()].filter((key) => key.startsWith("visited"));
    expect(keys()).toHaveLength(2);

    await spaces.delete(work.id);
    await visited.written();

    expect(visited.list(work.id)).toEqual([]);
    expect(keys()).toEqual([`visited:${home.id}`]);
    expect(visited.list(home.id)).toHaveLength(1);
  });
});
