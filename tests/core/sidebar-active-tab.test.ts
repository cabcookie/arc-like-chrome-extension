import { describe, expect, it } from "vitest";
import { startCore } from "../../src/core/core";
import { FakeAdapter } from "./fake-browser";

const settled = () => new Promise((done) => setTimeout(done, 0));

const activeTabs = async (adapter: FakeAdapter) =>
  ((await adapter.send({ type: "sidebarState" })) as { activeTabs: unknown[] }).activeTabs;

// ARC-33: the header shows the address of the tab the user looks at, and both
// lists highlight it. Firefox gives each window its own sidebar, so the core
// tells the tab each window shows.
describe("the tab each window shows", () => {
  it("is the active tab of each window when the core starts", async () => {
    const adapter = new FakeAdapter();
    const { tabList } = adapter.browser;
    const first = tabList.add("https://one.example/", undefined, "One", 1);
    tabList.add("https://two.example/", undefined, "Two", 1);
    const other = tabList.add("https://three.example/", undefined, "Three", 2);
    tabList.activate(first.id);
    tabList.activate(other.id);

    await startCore(adapter);

    expect(await activeTabs(adapter)).toEqual([
      { windowId: 1, tabId: first.id, url: "https://one.example/" },
      { windowId: 2, tabId: other.id, url: "https://three.example/" },
    ]);
  });

  it("follows the user to another tab, and the tab to another page", async () => {
    const adapter = new FakeAdapter();
    const core = await startCore(adapter);
    const { tabList } = adapter.browser;
    const space = core.spaces.active()!;
    tabList.add("https://one.example/", space.containerId);
    const second = tabList.add("https://two.example/", space.containerId);

    tabList.activate(second.id);
    tabList.update(second.id, { url: "https://two.example/next" });
    await settled();

    expect(await activeTabs(adapter)).toEqual([
      { windowId: 1, tabId: second.id, url: "https://two.example/next" },
    ]);
  });

  it("forgets a window whose tabs all closed", async () => {
    const adapter = new FakeAdapter();
    const core = await startCore(adapter);
    const { tabList } = adapter.browser;
    const tab = tabList.add("https://one.example/", core.spaces.active()!.containerId, "One", 3);
    tabList.activate(tab.id);
    await settled();

    tabList.close(tab.id);
    await settled();

    expect(await activeTabs(adapter)).toEqual([]);
  });
});
