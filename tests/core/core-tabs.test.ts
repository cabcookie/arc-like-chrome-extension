import { describe, expect, it } from "vitest";
import { startCore } from "../../src/core/core";
import { FakeAdapter } from "./fake-browser";

const settled = () => new Promise((done) => setTimeout(done, 0));

describe("the core's temporary tabs", () => {
  it("lists the active Space's temporary tabs when the sidebar asks", async () => {
    const adapter = new FakeAdapter();
    const core = await startCore(adapter);
    const work = await core.spaces.create({ name: "Work", color: "blue" });
    const tab = adapter.browser.tabList.add("https://example.com/", work.containerId, "Example");
    await settled();

    await expect(adapter.send({ type: "temporaryTabs" })).resolves.toEqual([
      { id: tab.id, title: "Example", url: "https://example.com/", favIconUrl: undefined },
    ]);
    expect(core.temporaryTabs.list()).toHaveLength(1);
  });

  it("opens a new temporary tab in the active Space when the sidebar asks", async () => {
    const adapter = new FakeAdapter();
    const core = await startCore(adapter);
    const work = await core.spaces.create({ name: "Work", color: "blue" });

    const tab = (await adapter.send({ type: "openTemporaryTab" })) as { id: number };
    await adapter.send({ type: "openTemporaryTab", url: "https://example.com/" });

    expect(adapter.browser.tabList.open.get(tab.id)).toMatchObject({
      containerId: work.containerId,
      url: "about:newtab",
    });
    expect([...adapter.browser.tabList.open.values()].map((t) => t.url)).toEqual([
      "about:newtab",
      "https://example.com/",
    ]);
  });

  it("leaves an openTemporaryTab message with a URL that is no string unanswered", () => {
    const adapter = new FakeAdapter();
    void startCore(adapter);

    expect(adapter.send({ type: "openTemporaryTab", url: 7 })).toBeUndefined();
  });

  it("adopts a tab that opens in the default container into the active Space", async () => {
    const adapter = new FakeAdapter();
    const core = await startCore(adapter);
    const work = await core.spaces.create({ name: "Work", color: "blue" });
    adapter.browser.tabList.add("https://example.com/", undefined);
    await settled();

    expect([...adapter.browser.tabList.open.values()]).toEqual([
      expect.objectContaining({ url: "https://example.com/", containerId: work.containerId }),
    ]);
    expect(core.adoption.enabled()).toBe(true);
  });

  it("leaves out the bound tab of an entry it opened, and lists it again once unpinned", async () => {
    const adapter = new FakeAdapter();
    const core = await startCore(adapter);
    const work = await core.spaces.create({ name: "Work", color: "blue" });
    const docs = adapter.browser.add(work.folderId, "Docs", "https://docs.example/");
    adapter.browser.tabList.add("https://temporary.example/", work.containerId);
    await core.pinned.open(docs);
    await settled();

    expect(core.temporaryTabs.list().map((t) => t.url)).toEqual(["https://temporary.example/"]);

    adapter.browser.removeTree(docs);
    await settled();

    expect(core.temporaryTabs.list().map((t) => t.url)).toEqual([
      "https://docs.example/",
      "https://temporary.example/",
    ]);
  });
});
