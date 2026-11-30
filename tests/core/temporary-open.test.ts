import { describe, expect, it } from "vitest";
import { Spaces } from "../../src/core/spaces/spaces";
import { TemporaryTabs } from "../../src/core/tabs/temporary";
import { FakeAdapter } from "./fake-browser";
import { settled, tabsStarted } from "./tabs-started";

describe("opening a temporary tab", () => {
  it("opens the browser's new tab page in the active Space's container, active", async () => {
    const { tabs, browser, work } = await tabsStarted();

    const tab = await tabs.open();
    await settled();

    expect(browser.open.get(tab.id)).toMatchObject({
      containerId: work.containerId,
      url: "about:newtab",
      active: true,
    });
    expect(tabs.list().map((t) => t.id)).toEqual([tab.id]);
  });

  it("opens a given URL in the active Space's container", async () => {
    const { tabs, spaces, browser, home } = await tabsStarted();
    await spaces.switchTo(home.id);

    const tab = await tabs.open("https://example.com/");

    expect(tab).toMatchObject({ url: "https://example.com/" });
    expect(browser.open.get(tab.id)?.containerId).toBe(home.containerId);
  });

  it("refuses while there is no Space", async () => {
    const adapter = new FakeAdapter();
    const spaces = new Spaces(adapter);
    await spaces.start();
    const tabs = new TemporaryTabs(adapter, spaces, new Set<number>());
    await tabs.start();

    await expect(tabs.open()).rejects.toThrow("There is no active Space");
    expect(adapter.browser.tabList.open.size).toBe(0);
  });
});
