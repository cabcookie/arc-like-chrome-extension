import { describe, expect, it } from "vitest";
import { startCore } from "../../src/core/core";
import { FakeAdapter } from "./fake-browser";

// ARC-100: each result of the core's searchSpace request carries the favicon
// the core has for it.
const settled = () => new Promise((done) => setTimeout(done, 0));
const TAB_ICON = "data:image/png;base64,VEFC";
const ENTRY_ICON = "data:image/png;base64,RU5U";

async function withWorkSpace() {
  const adapter = new FakeAdapter();
  const core = await startCore(adapter);
  await adapter.send({ type: "setExperimental", on: true });
  const work = core.spaces.active()!;
  const search = async (query: string) =>
    (await adapter.send({ type: "searchSpace", query })) as { kind: string; url: string; favIconUrl?: string }[];
  return { adapter, core, work, browser: adapter.browser, search };
}

describe("the core's search results' favicons", () => {
  it("gives an open tab's result the tab's favicon", async () => {
    const { browser, work, search } = await withWorkSpace();
    const tab = browser.tabList.add("https://report.example/tab", work.containerId, "Report tab");
    browser.tabList.update(tab.id, { favIconUrl: TAB_ICON });
    await settled();

    expect(await search("report")).toEqual([expect.objectContaining({ kind: "tab", favIconUrl: TAB_ICON })]);
  });

  it("gives an open pinned entry's result its bound tab's favicon", async () => {
    const { adapter, browser, work, search } = await withWorkSpace();
    const entry = browser.add(work.folderId, "Docs", "https://docs.example/");
    await adapter.send({ type: "openEntry", entryId: entry });
    const tabId = [...browser.tabs.open.keys()].at(-1)!;
    browser.tabList.update(tabId, { favIconUrl: ENTRY_ICON });
    await settled();

    expect(await search("docs")).toEqual([
      expect.objectContaining({ kind: "entry", opens: "focusTab", favIconUrl: ENTRY_ICON }),
    ]);
  });

  it("gives a closed pinned entry's result the favicon its tab last showed, as the sidebar does (ARC-68)", async () => {
    const { adapter, browser, work, search } = await withWorkSpace();
    const entry = browser.add(work.folderId, "Docs", "https://docs.example/");
    await adapter.send({ type: "openEntry", entryId: entry });
    const tabId = [...browser.tabs.open.keys()].at(-1)!;
    browser.tabList.update(tabId, { favIconUrl: ENTRY_ICON });
    await settled();
    browser.tabs.close(tabId);
    await settled();

    expect(await search("docs")).toEqual([
      expect.objectContaining({ kind: "entry", opens: "openEntry", favIconUrl: ENTRY_ICON }),
    ]);
  });

  it("gives a visited page's result the favicon its tab showed when the visit was recorded", async () => {
    const { browser, work, search } = await withWorkSpace();
    browser.visits.load({ containerId: work.containerId, url: "https://news.example/", title: "News", favIconUrl: TAB_ICON });

    expect(await search("news")).toEqual([expect.objectContaining({ kind: "page", favIconUrl: TAB_ICON })]);
  });
});
