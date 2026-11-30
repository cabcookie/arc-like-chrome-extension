import { describe, expect, it } from "vitest";
import { adoptionStarted, settled } from "./adoption-started";

describe("adopting a tab that opens outside every Space", () => {
  it("reopens it in the active Space's container, in its place, and closes the original", async () => {
    const { browser, work } = await adoptionStarted();
    browser.add("https://other.example/", work.containerId);
    const original = browser.add("https://example.com/", undefined, "Example");
    await settled();

    expect(browser.open.has(original.id)).toBe(false);
    const adopted = [...browser.open.values()].filter((t) => t.url === "https://example.com/");
    expect(adopted).toEqual([
      expect.objectContaining({
        containerId: work.containerId,
        windowId: original.windowId,
        index: original.index,
      }),
    ]);
  });

  it("keeps the original tab's focus on the adopted one", async () => {
    const { browser, work } = await adoptionStarted();
    const original = browser.add("about:blank", undefined);
    browser.open.get(original.id)!.active = true;
    browser.update(original.id, { url: "https://example.com/" });
    await settled();

    expect([...browser.open.values()]).toEqual([
      expect.objectContaining({ url: "https://example.com/", containerId: work.containerId, active: true }),
    ]);
  });

  it("waits for the page of a tab that opens blank, as a link from another app does", async () => {
    const { browser, work } = await adoptionStarted();
    const original = browser.add("about:blank", undefined);
    await settled();
    expect(browser.open.has(original.id)).toBe(true);

    browser.update(original.id, { url: "https://example.com/" });
    await settled();

    expect([...browser.open.values()]).toEqual([
      expect.objectContaining({ url: "https://example.com/", containerId: work.containerId }),
    ]);
  });

  it.each([
    "about:newtab",
    "about:preferences",
    "file:///home/user/notes.html",
    "https://addons.mozilla.org/firefox/",
    "moz-extension://1234/page.html",
    "data:text/html,hello",
  ])("leaves a tab on %s where it is", async (url) => {
    const { browser } = await adoptionStarted();
    const original = browser.add(url, undefined);
    await settled();

    expect([...browser.open.values()]).toEqual([expect.objectContaining({ id: original.id })]);
  });

  it("leaves a tab where it is once its first page could not be reopened", async () => {
    const { browser } = await adoptionStarted();
    const original = browser.add("about:blank", undefined);
    browser.update(original.id, { url: "about:newtab" });
    browser.update(original.id, { url: "https://example.com/" });
    await settled();

    expect([...browser.open.values()]).toEqual([
      expect.objectContaining({ id: original.id, containerId: undefined }),
    ]);
  });

  it("leaves tabs in a container alone, a Space's or another", async () => {
    const { browser, work } = await adoptionStarted();
    browser.add("https://a.example/", work.containerId);
    browser.add("https://b.example/", "firefox-container-99");
    browser.add("https://c.example/", "firefox-private");
    await settled();

    expect([...browser.open.keys()]).toEqual([1, 2, 3]);
  });

  it("leaves tabs that were open before it started", async () => {
    const { browser } = await adoptionStarted({
      before: (adapter) => void adapter.browser.tabList.add("https://example.com/", undefined),
    });
    await settled();

    expect([...browser.open.values()]).toEqual([expect.objectContaining({ id: 1, containerId: undefined })]);
  });

  it("leaves the tab while there is no Space", async () => {
    const { browser } = await adoptionStarted({ noSpace: true });
    browser.add("https://example.com/", undefined);
    await settled();

    expect([...browser.open.values()]).toEqual([expect.objectContaining({ id: 1, containerId: undefined })]);
  });

  it("adopts a tab once, however often it changes, and never adopts the new tab", async () => {
    const { adapter, browser } = await adoptionStarted();
    let created = 0;
    const create = adapter.tabList.create.bind(adapter.tabList);
    adapter.tabList.create = (details) => {
      created++;
      return create(details);
    };
    const original = browser.add("about:blank", undefined);
    browser.update(original.id, { url: "https://example.com/" });
    browser.update(original.id, { title: "Example" });
    browser.update(original.id, { url: "https://example.com/next" });
    await settled();
    await settled();

    expect(created).toBe(1);
    expect(browser.open.size).toBe(1);
  });

  it("closes the original only after the new tab exists", async () => {
    const { adapter, browser } = await adoptionStarted();
    const seenAtRemove: string[][] = [];
    const remove = adapter.tabList.remove.bind(adapter.tabList);
    adapter.tabList.remove = (tabId) => {
      seenAtRemove.push([...browser.open.values()].map((t) => `${t.id} ${t.containerId ?? "default"}`));
      return remove(tabId);
    };
    const original = browser.add("https://example.com/", undefined);
    await settled();

    expect(seenAtRemove).toEqual([[`${original.id} default`, `${original.id + 1} firefox-container-2`]]);
  });

  it("keeps the original when the new tab cannot be opened", async () => {
    const { browser } = await adoptionStarted();
    browser.failNextCreate = true;
    const original = browser.add("https://example.com/", undefined);
    await settled();

    expect([...browser.open.values()]).toEqual([expect.objectContaining({ id: original.id })]);
  });
});

describe("the adoption setting", () => {
  it("is on by default", async () => {
    const { adoption } = await adoptionStarted();

    expect(adoption.enabled()).toBe(true);
  });

  it("leaves tabs where they are when turned off", async () => {
    const { adoption, browser } = await adoptionStarted();
    await adoption.setEnabled(false);
    browser.add("https://example.com/", undefined);
    await settled();

    expect([...browser.open.values()]).toEqual([expect.objectContaining({ id: 1, containerId: undefined })]);
  });

  it("is stored in storage.local and read again at start", async () => {
    const first = await adoptionStarted();
    await first.adoption.setEnabled(false);
    expect(first.adapter.browser.storage.get("settings")).toEqual({ version: 1, adoptTabs: false });

    const { adoption } = await adoptionStarted({ adapter: first.adapter });

    expect(adoption.enabled()).toBe(false);
  });

  it("takes its default when the stored settings are unreadable", async () => {
    const { adoption } = await adoptionStarted({
      before: (adapter) => adapter.browser.storage.set("settings", { version: 99, adoptTabs: false }),
    });

    expect(adoption.enabled()).toBe(true);
  });
});
