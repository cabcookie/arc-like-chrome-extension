// Pinned split pairs in the core (ARC-93, choices 42 to 49): a pair's two
// pages pinned as one folder (pinned-pair.ts), opened side by side in two
// tiled windows, and unpinned with an undo. Each page's tab is bound as a
// pinned tab's is, so it is found again after a restart (ARC-32). Every
// request is refused while the flag "split-pairs" is off.

import type { BrowserAdapter, Tab } from "../adapter";
import type { ExperimentalFlags } from "../experimental/flags";
import type { Pinned } from "../pinned/pinned";
import type { Space } from "../spaces/stored";
import type { Spaces } from "../spaces/spaces";
import { pairFolderTitle } from "./pinned-pair";
import { SPLIT_PAIRS_FEATURE, type SplitPairs } from "./split-pairs";

/** A page's title for the pair's name and its bookmark: the tab's title, else its address. */
const titleOf = (tab: Tab & { url: string }): string => tab.title ?? tab.url;

export class PinnedPairs {
  constructor(
    private readonly adapter: BrowserAdapter,
    private readonly spaces: Spaces,
    private readonly pinned: Pinned,
    private readonly windows: SplitPairs,
    private readonly flags: ExperimentalFlags,
  ) {}

  /**
   * Pins the pair whose window shows the tab: a folder "◫ {left} + {right}"
   * at the end of the active Space's folder with a new bookmark of each page
   * the two windows show, and both tabs bound to them without reloading. A
   * tab bound to a pinned tab moves to the pair; the pinned tab stays.
   */
  pin(tabId: number): Promise<{ pairId: string }> {
    const space = this.activeSpace();
    return this.pinned.withBindings(async (access) => {
      const [left, right] = await this.pages(space, tabId);
      const { bookmarks } = this.adapter;
      const pairId = await bookmarks.createFolder(space.folderId, pairFolderTitle(`${titleOf(left)} + ${titleOf(right)}`));
      for (const tab of [left, right]) {
        const entry = { title: titleOf(tab), url: tab.url };
        const id = await bookmarks.create({ parentId: pairId, ...entry });
        await access.bind({ id, ...entry }, tab, { reported: true });
      }
      return { pairId };
    });
  }

  /** The tabs the two windows of the tab's pair show, left first. */
  private async pages(space: Space, tabId: number): Promise<[Tab & { url: string }, Tab & { url: string }]> {
    const { tabs, splitPairs } = this.adapter;
    const tab = await tabs.get(tabId);
    const pair = tab && this.windows.pairOf(tab.windowId);
    if (!pair) throw new Error(`The tab ${tabId} is in no window of a split pair`);
    const shown = await Promise.all(
      [pair.left, pair.right].map(async (windowId) => {
        const id = await splitPairs.activeTab(windowId);
        return id === undefined ? undefined : tabs.get(id);
      }),
    );
    const [left, right] = shown.map((page) => {
      if (page?.url === undefined || page.containerId !== space.containerId) {
        throw new Error("A window of the pair shows no page of the active Space");
      }
      return page as Tab & { url: string };
    });
    return [left!, right!];
  }

  private activeSpace(): Space {
    if (!this.flags.isOn(SPLIT_PAIRS_FEATURE)) throw new Error("Split pairs are off");
    const space = this.spaces.active();
    if (!space) throw new Error("There is no active Space");
    return space;
  }
}
