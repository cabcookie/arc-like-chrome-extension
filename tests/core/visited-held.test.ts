import { describe, expect, it } from "vitest";
import { FakeAdapter } from "./fake-browser";
import { visitsStarted } from "./visits-started";

// ARC-97: whether any Space's list holds a page, for the options page's
// Forget visited pages, which is grey while every list is empty.

const settled = () => new Promise((done) => setTimeout(done, 0));

describe("whether any Space's list of visited pages holds a page", () => {
  it("holds none before a page is recorded, and holds one once it is", async () => {
    const { visits, visited, home } = await visitsStarted();
    expect(visited.held()).toBe(false);

    visits.load({ containerId: home.containerId, url: "https://example.com/a" });

    expect(visited.held()).toBe(true);
  });

  it("holds none again once every list is forgotten", async () => {
    const { visits, visited, work, home } = await visitsStarted();
    visits.load({ containerId: work.containerId, url: "https://example.com/a" });
    visits.load({ containerId: home.containerId, url: "https://example.com/b" });

    await visited.forgetAll();

    expect(visited.held()).toBe(false);
  });

  it("holds the lists it read from storage", async () => {
    const { adapter, visits, work } = await visitsStarted();
    visits.load({ containerId: work.containerId, url: "https://example.com/a" });
    await settled();

    const { visited } = await visitsStarted({ adapter: new FakeAdapter(adapter.browser) });

    expect(visited.held()).toBe(true);
  });

  it("tells its listeners when that changes, and only then", async () => {
    const { visits, visited, work, home, spaces } = await visitsStarted();
    const heard: boolean[] = [];
    visited.onHeldChange((held) => heard.push(held));

    visits.load({ containerId: work.containerId, url: "https://example.com/a" });
    visits.load({ containerId: work.containerId, url: "https://example.com/b" });
    visits.load({ containerId: home.containerId, url: "https://example.com/c" });
    await visited.forgetAll();
    await visited.forgetAll();
    visits.load({ containerId: home.containerId, url: "https://example.com/d" });
    await spaces.delete(home.id);
    await visited.written();

    expect(heard).toEqual([true, false, true, false]);
  });
});
