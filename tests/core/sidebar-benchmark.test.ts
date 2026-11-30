import { describe, expect, it } from "vitest";
import { startCore } from "../../src/core/core";
import { FakeAdapter } from "./fake-browser";

// Principle 5 for the sidebar (ARC-33): every action responds within 100 ms
// with 500 pinned entries. Measured against the fake adapter: the core's
// share, from the message to the state the panel shows next.
const BUDGET_MS = 100;
const settled = () => new Promise((done) => setTimeout(done, 0));

async function fiveHundredEntries() {
  const adapter = new FakeAdapter();
  const core = await startCore(adapter);
  const space = core.spaces.active()!;
  const work = await core.spaces.create({ name: "Work", color: "green" });
  const { browser } = adapter;
  const folders = Array.from({ length: 10 }, (_, i) => browser.add(space.folderId, `Folder ${i}`));
  const entries = Array.from({ length: 500 }, (_, i) =>
    browser.add(i < 250 ? folders[i % 10]! : space.folderId, `Entry ${i}`, `https://example.com/${i}`),
  );
  for (const id of entries.slice(0, 100)) await core.pinned.open(id);
  const tabs = Array.from({ length: 50 }, (_, i) => browser.tabList.add(`https://tab.example/${i}`, space.containerId));
  const sidebar = adapter.connectSidebar();
  await settled();
  return { adapter, core, space, work, folders, entries, tabs, sidebar };
}

/** The time from sending the message until the panel got the state after it. */
async function timed(adapter: FakeAdapter, sidebar: { posted: unknown[] }, message: unknown): Promise<number> {
  const before = sidebar.posted.length;
  const start = performance.now();
  await adapter.send(message);
  for (let i = 0; sidebar.posted.length === before; i++) {
    if (i > 200) throw new Error(`no state after ${JSON.stringify(message)}`);
    await settled();
  }
  return performance.now() - start;
}

describe("the sidebar, with 500 pinned entries", () => {
  it(`gives its whole state in under ${BUDGET_MS} ms`, async () => {
    const { adapter } = await fiveHundredEntries();

    const start = performance.now();
    await adapter.send({ type: "sidebarState" });

    expect(performance.now() - start).toBeLessThan(BUDGET_MS);
  });

  it(`gives its state with 500 closed entries, each with a kept favicon, in under ${BUDGET_MS} ms (ARC-68)`, async () => {
    const adapter = new FakeAdapter();
    const core = await startCore(adapter);
    const { browser } = adapter;
    const space = core.spaces.active()!;
    const entries = Array.from({ length: 500 }, (_, i) =>
      browser.add(space.folderId, `Entry ${i}`, `https://example.com/${i}`),
    );
    const icons = Object.fromEntries(entries.map((id, i) => [id, `data:image/png;base64,${i}${"A".repeat(8000)}`]));
    browser.storage.set("favicons", { version: 1, icons });
    browser.restart();
    const after = new FakeAdapter(browser);
    await startCore(after);

    const start = performance.now();
    const state = (await after.send({ type: "sidebarState" })) as { pinned: { children: { favIconUrl?: string }[] } };

    expect(performance.now() - start).toBeLessThan(BUDGET_MS);
    expect(state.pinned.children.filter((entry) => entry.favIconUrl !== undefined)).toHaveLength(500);
  });

  it(`gives its state in under ${BUDGET_MS} ms once 500 open entries' large favicons are scaled down (ARC-71)`, async () => {
    const adapter = new FakeAdapter();
    const core = await startCore(adapter);
    const { browser } = adapter;
    const space = core.spaces.active()!;
    const entries = Array.from({ length: 500 }, (_, i) =>
      browser.add(space.folderId, `Entry ${i}`, `https://example.com/${i}`),
    );
    for (const [i, id] of entries.entries()) {
      await core.pinned.open(id);
      const tabId = [...browser.tabs.open.keys()].at(-1)!;
      const large = `data:image/png;base64,${i}${"L".repeat(9000)}`;
      browser.decodable.set(large, `data:image/png;base64,${i}${"S".repeat(4000)}`);
      browser.tabList.update(tabId, { favIconUrl: large });
    }
    for (let i = 0; i < 20; i++) await settled();

    const start = performance.now();
    await adapter.send({ type: "sidebarState" });

    expect(performance.now() - start).toBeLessThan(BUDGET_MS);
    expect(browser.scaledDown).toHaveLength(500);
    expect(Object.keys((browser.storage.get("favicons") as { icons: object }).icons)).toHaveLength(500);
  });

  it(`answers each action with the next state in under ${BUDGET_MS} ms`, async () => {
    const { adapter, sidebar, space, work, folders, entries, tabs } = await fiveHundredEntries();
    const actions: unknown[] = [
      { type: "openEntry", entryId: entries[499] },
      { type: "openEntry", entryId: entries[0] },
      { type: "closeEntryTab", entryId: entries[1] },
      { type: "takeBackEntry", entryId: entries[2] },
      { type: "setFolderOpen", folderId: folders[0], open: false },
      { type: "openTemporaryTab" },
      { type: "focusTemporaryTab", tabId: tabs[0]!.id },
      { type: "closeTemporaryTab", tabId: tabs[1]!.id },
      { type: "reloadTab", tabId: tabs[0]!.id },
      { type: "movePinned", id: entries[499], parentId: folders[1], index: 0 },
      { type: "movePinned", id: folders[2], parentId: space.folderId, index: 0 },
      { type: "createFolder", parentId: folders[3], title: "New" },
      { type: "renameFolder", id: folders[4], title: "Renamed" },
      { type: "deleteFolder", id: folders[5], confirmed: true },
      { type: "switchSpace", spaceId: work.id },
      { type: "switchSpace", spaceId: space.id },
    ];
    for (const message of actions) {
      expect(await timed(adapter, sidebar, message), JSON.stringify(message)).toBeLessThan(BUDGET_MS);
    }
  });
});
