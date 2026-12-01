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
  /**
   * The entry's name a bound tab shows as its title (ARC-76), if any: a title
   * equal to it is not the page's own, and the list keeps the page's.
   */
  shownName?(tabId: number): string | undefined;
}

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
  private readonly changeListeners: (() => void)[] = [];

  /**
   * Registers the tab listeners at once, so no event is lost; events that
   * come before start() has read the open tabs are applied after it.
   */
  constructor(
    private readonly adapter: BrowserAdapter,
    private readonly spaces: Spaces,
    private readonly bound: BoundTabIds,
  ) {
    this.started = new Promise((resolve) => (this.markStarted = resolve));
    const { tabList } = adapter;
    const later = (work: () => void) =>
      void this.started.then(() => {
        work();
        for (const listener of this.changeListeners) listener();
      });
    const put = (tab: OpenTab) => later(() => this.tabs.set(tab.id, this.ownTitle(tab)));
    tabList.onCreated(put);
    tabList.onUpdated(put);
    tabList.onMoved(put);
    tabList.onRemoved((tabId) => later(() => this.tabs.delete(tabId)));
    tabList.onActivated((tabId, windowId) => later(() => this.activate(tabId, windowId)));
  }

  /** Registers a listener for every change of the open tabs, after it applied. */
  onChange(listener: () => void): void {
    this.changeListeners.push(listener);
  }

  /** The tab with its page's own title: a name it shows keeps the title it had before. */
  private ownTitle(tab: OpenTab): OpenTab {
    const known = this.tabs.get(tab.id);
    if (!known || tab.title !== this.bound.shownName?.(tab.id)) return tab;
    return { ...tab, title: known.title };
  }

  /** Reads the open tabs. Call once, after the Spaces have started. */
  async start(): Promise<void> {
    for (const tab of await this.adapter.tabList.all()) this.tabs.set(tab.id, tab);
    this.markStarted();
  }

  /**
   * Opens a new temporary tab in the active Space's container, as the active
   * tab: the URL when given, else the browser's new tab page. With
   * `nextToCurrent`, it opens right after the tab the user is looking at, in
   * that tab's window.
   */
  async open(url?: string, { nextToCurrent = false } = {}): Promise<TemporaryTab> {
    const space = this.spaces.active();
    if (!space) throw new Error("There is no active Space");
    const current = nextToCurrent ? await this.adapter.tabList.current() : undefined;
    const tab = await this.adapter.tabList.create({
      containerId: space.containerId,
      ...(url !== undefined && { url }),
      ...(current && { windowId: current.windowId, index: current.index + 1 }),
      active: true,
    });
    return toTemporary(tab);
  }

  /** Closes a temporary tab of the active Space; any other tab is refused. */
  async close(tabId: number): Promise<void> {
    await this.adapter.tabList.remove(this.temporary(tabId));
  }

  /** Makes a temporary tab of the active Space the one its window shows; any other tab is refused. */
  async focus(tabId: number): Promise<void> {
    await this.adapter.tabList.activate(this.temporary(tabId));
  }

  /**
   * Makes a temporary tab of the active Space the one its window shows, and
   * brings that window to the front when it is another; any other tab is refused.
   */
  async show(tabId: number): Promise<void> {
    await this.focus(tabId);
    const windowId = this.tabs.get(tabId)?.windowId;
    if (windowId !== undefined) await this.adapter.tabList.focusWindow(windowId);
  }

  private temporary(tabId: number): number {
    if (!this.list().some((tab) => tab.id === tabId)) {
      throw new Error(`The tab ${tabId} is no temporary tab of the active Space`);
    }
    return tabId;
  }

  /** The favicon of any open tab, when it has one. */
  favicon(tabId: number): string | undefined {
    return this.tabs.get(tabId)?.favIconUrl;
  }

  /** The tab each window shows, with its address, by window id. */
  activeTabs(): { windowId: number; tabId: number; url: string }[] {
    return [...this.tabs.values()]
      .filter((tab) => tab.active)
      .sort((a, b) => a.windowId - b.windowId)
      .map((tab) => ({ windowId: tab.windowId, tabId: tab.id, url: tab.url }));
  }

  private activate(tabId: number, windowId: number): void {
    for (const tab of this.tabs.values()) {
      if (tab.windowId === windowId) this.tabs.set(tab.id, { ...tab, active: tab.id === tabId });
    }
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
