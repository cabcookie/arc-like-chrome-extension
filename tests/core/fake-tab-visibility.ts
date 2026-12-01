import type { TabVisibilityAdapter, VisibleTab } from "../../src/core/tabs/adapter";
import type { FakeBrowser } from "./fake-browser";

/**
 * Which of the fake browser's tabs are hidden, and when each was last used.
 * Like Firefox, it refuses to hide the active tab.
 */
export class FakeTabVisibility {
  hidden = new Set<number>();
  /** The tabs that play sound. */
  audible = new Set<number>();
  /** The tabs the user pinned with Firefox's own pinning. */
  nativePinned = new Set<number>();
  private readonly lastUsed = new Map<number, number>();
  private clock = 0;

  constructor(private readonly browser: FakeBrowser) {
    browser.tabList.removed.push((id) => this.hidden.delete(id));
  }

  /** The user makes the tab the active one and focuses its window, as a click on it would. */
  use(id: number): void {
    // activate() refuses a tab that is not open, and reports the new active tab.
    this.browser.tabList.activate(id);
    this.browser.tabs.focused = id;
    this.lastUsed.set(id, ++this.clock);
  }

  /** Firefox restarted and gave every tab a new id; hidden tabs stay hidden. */
  renumber(ids: Map<number, number>): void {
    this.hidden = new Set([...this.hidden].map((id) => ids.get(id) ?? id));
    const lastUsed = [...this.lastUsed].map(([id, time]) => [ids.get(id) ?? id, time] as const);
    this.lastUsed.clear();
    for (const [id, time] of lastUsed) this.lastUsed.set(id, time);
  }

  /** The tabs that are hidden now, by id, in ascending order. */
  hiddenIds(): number[] {
    return [...this.hidden].sort((a, b) => a - b);
  }

  /** Sets when the user last used the tab, in milliseconds since the epoch. */
  setLastAccessed(id: number, time: number): void {
    this.lastUsed.set(id, time);
  }

  lastAccessed(id: number): number {
    return this.lastUsed.get(id) ?? 0;
  }
}

export class FakeTabVisibilityAdapter implements TabVisibilityAdapter {
  constructor(private readonly browser: FakeBrowser) {}

  async all(): Promise<VisibleTab[]> {
    const { tabList, tabVisibility } = this.browser;
    return [...tabList.open.values()].map((tab) => ({
      id: tab.id,
      windowId: tab.windowId,
      containerId: tab.containerId ?? "firefox-default",
      url: tab.url,
      hidden: tabVisibility.hidden.has(tab.id),
      lastAccessed: tabVisibility.lastAccessed(tab.id),
      active: tab.active,
      audible: tabVisibility.audible.has(tab.id),
      pinned: tabVisibility.nativePinned.has(tab.id),
    }));
  }

  async hide(tabIds: number[]): Promise<void> {
    const { tabList, tabVisibility } = this.browser;
    for (const id of tabIds) {
      const tab = tabList.open.get(id);
      if (!tab) throw new Error(`No tab ${id}`);
      // Firefox skips the active tab without an error.
      if (!tab.active) tabVisibility.hidden.add(id);
    }
  }

  async show(tabIds: number[]): Promise<void> {
    for (const id of tabIds) this.browser.tabVisibility.hidden.delete(id);
  }
}
