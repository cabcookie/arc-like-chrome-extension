import { describe, expect, it } from "vitest";
import { settled, tabsStarted } from "./tabs-started";

describe("the temporary tabs", () => {
  it("lists the tabs open at start in the active Space's container, newest first", async () => {
    const { tabs } = await tabsStarted({
      before: (adapter) => {
        const work = adapter.browser.tabList;
        const [workId] = [...adapter.browser.containers.keys()];
        work.add("https://a.example/", workId, "A");
        work.add("https://b.example/", workId, "B");
      },
    });

    expect(tabs.list()).toEqual([
      { id: 2, title: "B", url: "https://b.example/", favIconUrl: undefined },
      { id: 1, title: "A", url: "https://a.example/", favIconUrl: undefined },
    ]);
  });

  it("leaves out tabs of other Spaces, other containers and the default container", async () => {
    const { tabs, browser, work, home } = await tabsStarted();
    browser.add("https://work.example/", work.containerId);
    browser.add("https://home.example/", home.containerId);
    browser.add("https://other.example/", "firefox-container-99");
    browser.add("about:newtab", undefined);
    await settled();

    expect(tabs.list().map((t) => t.url)).toEqual(["https://work.example/"]);
  });

  it("leaves out bound tabs", async () => {
    const bound = new Set<number>();
    const { tabs, browser, work } = await tabsStarted({ bound });
    const pinned = browser.add("https://pinned.example/", work.containerId);
    browser.add("https://temporary.example/", work.containerId);
    bound.add(pinned.id);
    await settled();

    expect(tabs.list().map((t) => t.url)).toEqual(["https://temporary.example/"]);
  });

  it("shows a new tab at the top", async () => {
    const { tabs, browser, work } = await tabsStarted();
    browser.add("https://old.example/", work.containerId);
    browser.add("https://new.example/", work.containerId, "New");
    await settled();

    expect(tabs.list()[0]).toMatchObject({ title: "New", url: "https://new.example/" });
  });

  it("follows a tab's new URL, title and favicon", async () => {
    const { tabs, browser, work } = await tabsStarted();
    const tab = browser.add("https://a.example/", work.containerId, "A");
    browser.update(tab.id, {
      url: "https://a.example/next",
      title: "Next",
      favIconUrl: "https://a.example/icon.png",
    });
    await settled();

    expect(tabs.list()).toEqual([
      { id: tab.id, title: "Next", url: "https://a.example/next", favIconUrl: "https://a.example/icon.png" },
    ]);
  });

  it("keeps a tab moved to another window", async () => {
    const { tabs, browser, work } = await tabsStarted();
    const tab = browser.add("https://a.example/", work.containerId);
    browser.move(tab.id, 2, 0);
    await settled();

    expect(tabs.list().map((t) => t.id)).toEqual([tab.id]);
  });

  it("removes a closed tab from the list", async () => {
    const { tabs, browser, work } = await tabsStarted();
    const kept = browser.add("https://kept.example/", work.containerId);
    const closed = browser.add("https://closed.example/", work.containerId);
    browser.close(closed.id);
    await settled();

    expect(tabs.list().map((t) => t.id)).toEqual([kept.id]);
  });

  it("shows the other Space's tabs after a switch", async () => {
    const { tabs, spaces, browser, work, home } = await tabsStarted();
    browser.add("https://work.example/", work.containerId);
    browser.add("https://home.example/", home.containerId);
    await spaces.switchTo(home.id);
    await settled();

    expect(tabs.list().map((t) => t.url)).toEqual(["https://home.example/"]);
  });

  it("hears of tabs that open while it starts", async () => {
    const { tabs } = await tabsStarted({
      before: (adapter) => {
        const [workId] = [...adapter.browser.containers.keys()];
        // all() answers after this tab opened, but the event comes first.
        const original = adapter.tabList.all.bind(adapter.tabList);
        adapter.tabList.all = async () => {
          const result = await original();
          adapter.browser.tabList.add("https://late.example/", workId);
          return result;
        };
      },
    });
    await settled();

    expect(tabs.list().map((t) => t.url)).toEqual(["https://late.example/"]);
  });
});
