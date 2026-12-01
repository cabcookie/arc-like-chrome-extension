import type { ActiveTab, Tab, TabAdapter } from "../../src/core/adapter";
import type { FakeBrowser } from "./fake-browser";

/**
 * The fake browser's open tabs, with the one that has focus. Every tab is
 * also in the browser's tab list, as Firefox's one tabs API shows the same
 * tabs to every part of the adapter.
 */
export class FakeTabs {
  open = new Map<number, Tab>();
  focused: number | undefined;
  /** Whether a browser window has focus; false while the bookmark manager or another app has it. */
  windowFocused = true;
  /** The tabs in a private window. */
  privateTabs = new Set<number>();
  removedListeners: ((tabId: number) => void)[] = [];
  updatedListeners: ((tab: Tab) => void)[] = [];

  constructor(private readonly browser: FakeBrowser) {
    browser.tabList.removed.push((id) => this.forget(id));
  }

  /**
   * Opens a tab, as the user or the extension would; in a private window with
   * `private`, and in the window `windowId` (1 without one).
   */
  add(
    url: string,
    containerId: string,
    { private: inPrivate = false, windowId = 1 }: { private?: boolean; windowId?: number } = {},
  ): Tab {
    if (containerId !== "firefox-default" && !this.browser.containers.has(containerId)) {
      throw new Error(`No container ${containerId}`);
    }
    const container = containerId === "firefox-default" ? undefined : containerId;
    const listed = this.browser.tabList.add(url, container, url, windowId, windowId !== 1);
    const tab: Tab = { id: listed.id, windowId, containerId, url };
    this.open.set(tab.id, tab);
    if (inPrivate) this.privateTabs.add(tab.id);
    return { ...tab };
  }

  /** Makes the tab the active one in the focused window, as the user would. */
  activate(id: number): void {
    if (!this.open.has(id)) throw new Error(`No tab ${id}`);
    this.focused = id;
  }

  /**
   * The tab shows another page, as after the user followed a link, went back
   * or a redirect; Firefox reports the new URL and title. With a title, a new
   * page loaded; without one, the page changed its URL itself
   * (`history.pushState`) and kept its title.
   */
  navigate(id: number, url: string, title?: string): void {
    const tab = this.open.get(id);
    if (!tab) throw new Error(`No tab ${id}`);
    if (title !== undefined) this.browser.tabTitles.loaded(id);
    const shown: Tab = { ...tab, url, ...(title === undefined ? {} : { title }) };
    this.open.set(id, shown);
    this.browser.tabList.update(id, title === undefined ? { url } : { url, title });
    for (const listener of this.updatedListeners) listener({ ...shown });
  }

  /** The tab's page changed its title; Firefox reports it. */
  retitle(id: number, title: string): void {
    const tab = this.open.get(id);
    if (!tab) throw new Error(`No tab ${id}`);
    const shown: Tab = { ...tab, title };
    this.open.set(id, shown);
    this.browser.tabList.update(id, { title });
    for (const listener of this.updatedListeners) listener({ ...shown });
  }

  /** Closes a tab, as the user would with Cmd+W. */
  close(id: number): void {
    if (!this.open.has(id)) throw new Error(`No tab ${id}`);
    this.browser.tabList.close(id);
  }

  /** The core's listeners are gone, as when its background script stops. */
  dropListeners(): void {
    this.removedListeners = [];
    this.updatedListeners = [];
  }

  /** Each tab gets a new id, as after a restart of Firefox; listeners are gone. */
  restart(): void {
    const ids = this.browser.tabList.renumber();
    this.browser.tabVisibility.renumber(ids);
    const tabs = [...this.open.values()];
    this.open.clear();
    this.dropListeners();
    for (const tab of tabs) {
      const id = ids.get(tab.id)!;
      this.open.set(id, { ...tab, id });
    }
  }

  private forget(id: number): void {
    if (!this.open.delete(id)) return;
    if (this.focused === id) this.focused = undefined;
    for (const listener of this.removedListeners) listener(id);
  }
}

export class FakeTabAdapter implements TabAdapter {
  constructor(private readonly browser: FakeBrowser) {}

  async open(url: string, containerId: string): Promise<Tab> {
    return this.browser.tabs.add(url, containerId);
  }

  async focus(tab: Tab): Promise<void> {
    // Firefox reports the tab that becomes the active one, as for a click on
    // it; use() does, and refuses a tab that is not open.
    this.browser.tabVisibility.use(tab.id);
  }

  async get(id: number): Promise<Tab | undefined> {
    const tab = this.browser.tabs.open.get(id);
    return tab && { ...tab };
  }

  async active(): Promise<ActiveTab | undefined> {
    const { tabs } = this.browser;
    const tab = tabs.windowFocused && tabs.focused !== undefined ? tabs.open.get(tabs.focused) : undefined;
    return tab && { ...tab, private: tabs.privateTabs.has(tab.id) };
  }

  async all(): Promise<Tab[]> {
    return [...this.browser.tabs.open.values()].map((tab) => ({ ...tab }));
  }

  async navigate(id: number, url: string): Promise<void> {
    this.browser.tabs.navigate(id, url);
  }

  onRemoved(listener: (tabId: number) => void): void {
    this.browser.tabs.removedListeners.push(listener);
  }

  onUpdated(listener: (tab: Tab) => void): void {
    this.browser.tabs.updatedListeners.push(listener);
  }
}
