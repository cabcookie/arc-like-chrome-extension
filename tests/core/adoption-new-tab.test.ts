import { describe, expect, it } from "vitest";
import { startCore } from "../../src/core/core";
import type { NewTab } from "../../src/core/tabs/adapter";
import { adoptionStarted, settled } from "./adoption-started";
import { FakeAdapter } from "./fake-browser";

// Cmd+T opens Firefox's new tab page in the default container; the active
// Space adopts it, so the new tab is a temporary tab of that Space (ARC-43).
describe("adopting a new tab on Firefox's new tab page", () => {
  it.each(["about:newtab", "about:home"])(
    "opens the new tab page in the active Space's container, in its place and focused, for %s",
    async (url) => {
      const { adapter, browser, work } = await adoptionStarted();
      const asked: NewTab[] = [];
      const create = adapter.tabList.create.bind(adapter.tabList);
      adapter.tabList.create = (details) => {
        asked.push(details);
        return create(details);
      };
      browser.add("https://other.example/", work.containerId);
      const original = browser.add(url, undefined, url, 1, true);
      await settled();

      expect(asked).toEqual([
        { containerId: work.containerId, windowId: original.windowId, index: original.index, active: true },
      ]);
      expect(browser.open.has(original.id)).toBe(false);
      expect([...browser.open.values()].filter((t) => t.containerId === work.containerId)).toEqual([
        expect.objectContaining({ url: "https://other.example/" }),
        expect.objectContaining({ url: "about:newtab", index: original.index, active: true }),
      ]);
    },
  );

  it("adopts a tab that opens blank and then shows the new tab page", async () => {
    const { browser, work } = await adoptionStarted();
    const original = browser.add("about:blank", undefined);
    browser.update(original.id, { url: "about:newtab" });
    await settled();

    expect([...browser.open.values()]).toEqual([
      expect.objectContaining({ url: "about:newtab", containerId: work.containerId }),
    ]);
  });

  it("adopts it once: the new tab is in a Space's container", async () => {
    const { adapter, browser } = await adoptionStarted();
    let created = 0;
    const create = adapter.tabList.create.bind(adapter.tabList);
    adapter.tabList.create = (details) => {
      created++;
      return create(details);
    };
    browser.add("about:newtab", undefined);
    await settled();
    await settled();

    expect(created).toBe(1);
    expect(browser.open.size).toBe(1);
  });

  it("leaves it where it is when adoption is off", async () => {
    const { adoption, browser } = await adoptionStarted();
    await adoption.setEnabled(false);
    const original = browser.add("about:newtab", undefined);
    await settled();

    expect([...browser.open.values()]).toEqual([
      expect.objectContaining({ id: original.id, containerId: undefined }),
    ]);
  });

  it("leaves a new tab in a private window, in a Space or in another container", async () => {
    const { browser, work } = await adoptionStarted();
    browser.add("about:newtab", "firefox-private");
    browser.add("about:newtab", work.containerId);
    browser.add("about:home", "firefox-container-99");
    await settled();

    expect([...browser.open.keys()]).toEqual([1, 2, 3]);
  });

  it("keeps the original, and closes the new tab, when the user navigated it during the swap", async () => {
    const { adapter, browser } = await adoptionStarted();
    const create = adapter.tabList.create.bind(adapter.tabList);
    adapter.tabList.create = async (details) => {
      // The user typed an address and pressed Enter before the swap ended.
      browser.update(1, { url: "https://typed.example/" });
      return create(details);
    };
    const original = browser.add("about:newtab", undefined);
    expect(original.id).toBe(1);
    await settled();

    expect([...browser.open.values()]).toEqual([
      expect.objectContaining({ id: original.id, url: "https://typed.example/", containerId: undefined }),
    ]);
  });

  it("leaves the new tab that a switch into an empty Space opens, so nothing loops", async () => {
    const adapter = new FakeAdapter();
    const core = await startCore(adapter);
    const club = await core.spaces.create({ name: "Club", color: "pink" });
    const asked: NewTab[] = [];
    const create = adapter.tabList.create.bind(adapter.tabList);
    adapter.tabList.create = (details) => {
      asked.push(details);
      return create(details);
    };
    await core.spaces.switchTo(club.id);
    await settled();
    await settled();

    expect(asked).toEqual([{ containerId: club.containerId, active: true }]);
    expect([...adapter.browser.tabList.open.values()]).toEqual([
      expect.objectContaining({ url: "about:newtab", containerId: club.containerId }),
    ]);
  });
});
