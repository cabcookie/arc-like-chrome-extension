import { startCore } from "../../../src/core/core";
import type { PinnedEntry, PinnedFolder } from "../../../src/core/pinned/tree";
import type { SidebarState } from "../../../src/core/sidebar/state";
import { FakeAdapter } from "../fake-browser";

export const AREA = { left: 0, top: 25, width: 1440, height: 875 };
export const LEFT = { left: 0, top: 25, width: 720, height: 875 };
export const RIGHT = { left: 720, top: 25, width: 720, height: 875 };

/** The window of the page the user Option+clicked in. */
export const FIRST_WINDOW = 7;

/**
 * A core with the flag "split-pairs" on and a split pair open (ARC-85): the
 * page "Docs" in the window 7, and the page "Mail" an Option+click opened in
 * a second window.
 */
export async function withSplitPair({ flag = true }: { flag?: boolean } = {}) {
  const adapter = new FakeAdapter();
  const core = await startCore(adapter);
  await adapter.send({ type: "setExperimental", on: true });
  const { browser } = adapter;
  const space = core.spaces.active()!;
  const left = browser.tabs.add("https://docs.example/", space.containerId, { windowId: FIRST_WINDOW });
  browser.tabs.retitle(left.id, "Docs");
  await browser.splitPairs.click({
    url: "https://mail.example/",
    area: AREA,
    tab: { id: left.id, windowId: FIRST_WINDOW, containerId: space.containerId, private: false },
  });
  const rightWindow = browser.splitPairs.windows[0]!.id;
  const right = (await adapter.splitPairs.activeTab(rightWindow))!;
  browser.tabs.retitle(right, "Mail");
  if (!flag) await adapter.send({ type: "setExperimental", on: false });
  const state = async () => (await adapter.send({ type: "sidebarState" })) as SidebarState;
  /** The pair's folder in the sidebar's state, and its two entries. */
  const pairIn = async (pairId: string) => {
    const folder = (await state()).pinned.children.find((node) => node.id === pairId) as PinnedFolder;
    return { folder, left: folder.children[0] as PinnedEntry, right: folder.children[1] as PinnedEntry };
  };
  return { adapter, browser, core, space, leftTab: left.id, rightTab: right, rightWindow, state, pairIn };
}
