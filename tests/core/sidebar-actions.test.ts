import { describe, expect, it } from "vitest";
import { startCore } from "../../src/core/core";
import { FakeAdapter } from "./fake-browser";

const settled = () => new Promise((done) => setTimeout(done, 0));

async function started() {
  const adapter = new FakeAdapter();
  const core = await startCore(adapter);
  const space = core.spaces.active()!;
  const other = await core.spaces.create({ name: "Work", color: "green" });
  return { adapter, browser: adapter.browser, core, space, other };
}

// ARC-33: what the sidebar asks the core to do, beyond opening entries and
// temporary tabs, which ARC-20 and ARC-21 answer.
describe("the sidebar's actions", () => {
  it("closes an open entry's tab, and the entry stays as closed", async () => {
    const { adapter, browser, core, space } = await started();
    const docs = browser.add(space.folderId, "Docs", "https://docs.example/");
    await core.pinned.open(docs);

    await adapter.send({ type: "closeEntryTab", entryId: docs });
    await settled();

    expect(browser.tabs.open.size).toBe(0);
    await expect(core.pinned.tree()).resolves.toMatchObject({ children: [{ id: docs, open: false }] });
  });

  it("refuses to close the tab of an entry outside the active Space", async () => {
    const { adapter, browser, core, other } = await started();
    const plan = browser.add(other.folderId, "Plan", "https://plan.example/");
    await core.spaces.switchTo(other.id);
    await core.pinned.open(plan);
    await core.spaces.switchTo(core.spaces.list()[0]!.id);

    await expect(adapter.send({ type: "closeEntryTab", entryId: plan })).rejects.toThrow();
    expect(browser.tabs.open.size).toBe(1);
  });

  it("closes a temporary tab of the active Space, and focuses one", async () => {
    const { adapter, browser, space } = await started();
    const first = browser.tabList.add("https://one.example/", space.containerId);
    const second = browser.tabList.add("https://two.example/", space.containerId);
    await settled();

    await adapter.send({ type: "focusTemporaryTab", tabId: second.id });
    await adapter.send({ type: "closeTemporaryTab", tabId: first.id });

    expect(browser.tabList.open.get(second.id)?.active).toBe(true);
    expect([...browser.tabList.open.keys()]).toEqual([second.id]);
  });

  it("refuses to close or focus a tab that is no temporary tab of the active Space", async () => {
    const { adapter, browser, other } = await started();
    const elsewhere = browser.tabList.add("https://work.example/", other.containerId);
    await settled();

    await expect(adapter.send({ type: "closeTemporaryTab", tabId: elsewhere.id })).rejects.toThrow();
    await expect(adapter.send({ type: "focusTemporaryTab", tabId: elsewhere.id })).rejects.toThrow();
    expect(browser.tabList.open.has(elsewhere.id)).toBe(true);
  });

  it("reloads a tab", async () => {
    const { adapter, browser, space } = await started();
    const tab = browser.tabList.add("https://one.example/", space.containerId);

    await adapter.send({ type: "reloadTab", tabId: tab.id });

    expect(browser.tabList.reloaded).toEqual([tab.id]);
  });

  it("takes a tab to the address typed into the header, and answers whether it did", async () => {
    const { adapter, browser, space } = await started();
    const tab = browser.tabs.add("https://one.example/", space.containerId);

    await expect(adapter.send({ type: "navigateTab", tabId: tab.id, text: "example.org/page" })).resolves.toBe(true);

    expect(browser.tabs.open.get(tab.id)?.url).toBe("https://example.org/page");
    expect(browser.searches).toEqual([]);
  });

  // ARC-50: other text is a search with Firefox's default engine, in that tab.
  it("searches for text that names no address in the tab, with the default engine", async () => {
    const { adapter, browser, space } = await started();
    const tab = browser.tabs.add("https://one.example/", space.containerId);

    await expect(adapter.send({ type: "navigateTab", tabId: tab.id, text: " firefox extensions " })).resolves.toBe(true);

    expect(browser.searches).toEqual([{ tabId: tab.id, text: "firefox extensions" }]);
    expect(browser.tabs.open.get(tab.id)?.url).toBe("https://one.example/");
  });

  it("does nothing with blank text, and answers that the tab stayed", async () => {
    const { adapter, browser, space } = await started();
    const tab = browser.tabs.add("https://one.example/", space.containerId);

    await expect(adapter.send({ type: "navigateTab", tabId: tab.id, text: "  " })).resolves.toBe(false);

    expect(browser.searches).toEqual([]);
    expect(browser.tabs.open.get(tab.id)?.url).toBe("https://one.example/");
  });

  it("leaves action messages with missing fields unanswered", () => {
    const adapter = new FakeAdapter();
    void startCore(adapter);

    for (const message of [
      { type: "closeEntryTab" },
      { type: "closeTemporaryTab", tabId: "7" },
      { type: "focusTemporaryTab" },
      { type: "reloadTab", tabId: "7" },
      { type: "navigateTab", tabId: 7 },
      { type: "navigateTab", text: "example.com" },
    ]) {
      expect(adapter.send(message), JSON.stringify(message)).toBeUndefined();
    }
  });
});
