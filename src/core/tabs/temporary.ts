// Temporary tabs in the core: every tab in the active Space's container that
// is not a bound tab (GENESIS.md, requirement 2).

import type { BrowserAdapter } from "../adapter";
import type { Spaces } from "../spaces/spaces";
import type { OpenTab } from "./adapter";

/** A temporary tab, as the sidebar lists it. */
export interface TemporaryTab {
  id: number;
  title: string;
  url: string;
  favIconUrl: string | undefined;
}

/** The bound tabs, which pinned entries own; every other tab is temporary. */
export interface BoundTabIds {
  has(tabId: number): boolean;
}

/** No tab is bound: what the core passes until pinned entries bind tabs. */
export const NO_BOUND_TABS: BoundTabIds = { has: () => false };

const toTemporary = ({ id, title, url, favIconUrl }: OpenTab): TemporaryTab => ({
  id,
  title,
  url,
  favIconUrl,
});

export class TemporaryTabs {
  /** Every open tab, by id, as the last event told. */
  private readonly tabs = new Map<number, OpenTab>();
  private readonly started: Promise<void>;
  private markStarted!: () => void;

  /**
   * Registers the tab listeners at once, so no event is lost; events that
   * come before start() has read the open tabs are applied after it.
   */
  constructor(
    private readonly adapter: BrowserAdapter,
    private readonly spaces: Spaces,
    private readonly bound: BoundTabIds = NO_BOUND_TABS,
  ) {
    this.started = new Promise((resolve) => (this.markStarted = resolve));
    const { tabList } = adapter;
    const put = (tab: OpenTab) => void this.started.then(() => this.tabs.set(tab.id, tab));
    tabList.onCreated(put);
    tabList.onUpdated(put);
    tabList.onMoved(put);
    tabList.onRemoved((tabId) => void this.started.then(() => this.tabs.delete(tabId)));
  }

  /** Reads the open tabs. Call once, after the Spaces have started. */
  async start(): Promise<void> {
    for (const tab of await this.adapter.tabList.all()) this.tabs.set(tab.id, tab);
    this.markStarted();
  }

  /**
   * Opens a new temporary tab in the active Space's container, as the active
   * tab: the URL when given, else the browser's new tab page.
   */
  async open(url?: string): Promise<TemporaryTab> {
    const space = this.spaces.active();
    if (!space) throw new Error("There is no active Space");
    const tab = await this.adapter.tabList.create({
      containerId: space.containerId,
      ...(url !== undefined && { url }),
      active: true,
    });
    return toTemporary(tab);
  }

  /** The active Space's temporary tabs, newest first. */
  list(): TemporaryTab[] {
    const containerId = this.spaces.active()?.containerId;
    if (containerId === undefined) return [];
    // Tab ids grow as tabs open, so the highest id is the newest tab.
    return [...this.tabs.values()]
      .filter((tab) => tab.containerId === containerId && !this.bound.has(tab.id))
      .sort((a, b) => b.id - a.id)
      .map(toTemporary);
  }
}
