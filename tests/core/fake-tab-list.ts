import type { NewTab, OpenTab, TabListAdapter } from "../../src/core/tabs/adapter";

type Listener<T> = (value: T) => void;

/** The fake browser's open tabs, changed as the user or the extension would. */
export class FakeTabList {
  open = new Map<number, OpenTab>();
  created: Listener<OpenTab>[] = [];
  updated: Listener<OpenTab>[] = [];
  moved: Listener<OpenTab>[] = [];
  removed: Listener<number>[] = [];
  activated: ((tabId: number, windowId: number) => void)[] = [];
  loaded: Listener<number>[] = [];
  /** The window the extension last focused, if any. */
  focusedWindow: number | undefined;
  /** The tab the user is looking at: the active tab of the last focused window, if any. */
  current: number | undefined;
  /** The tabs reloaded, in order. */
  reloaded: number[] = [];
  /** When set, the next create() fails, as Firefox does for a page it refuses. */
  failNextCreate = false;
  private nextId = 1;

  /**
   * Opens a tab, as the user would; listeners hear of it. An active tab is the
   * one its window shows from the start, as a tab opened with Cmd+T is.
   */
  add(url: string, containerId: string | undefined, title = url, windowId = 1, active = false): OpenTab {
    const index = [...this.open.values()].filter((t) => t.windowId === windowId).length;
    const tab: OpenTab = {
      id: this.nextId++,
      windowId,
      index,
      active,
      containerId,
      url,
      title,
      favIconUrl: undefined,
    };
    if (active) for (const other of this.open.values()) if (other.windowId === windowId) other.active = false;
    this.open.set(tab.id, tab);
    for (const listener of this.created) listener({ ...tab });
    return { ...tab };
  }

  /** Changes a tab's page, as a navigation would. */
  update(id: number, changes: Partial<Pick<OpenTab, "url" | "title" | "favIconUrl">>): void {
    const tab = this.get(id);
    Object.assign(tab, changes);
    for (const listener of this.updated) listener({ ...tab });
  }

  /** The tab's page has finished loading. */
  finishLoading(id: number): void {
    this.get(id);
    for (const listener of this.loaded) listener(id);
  }

  /** Makes a tab the one its window shows, as a click on it would. */
  activate(id: number): void {
    const tab = this.get(id);
    for (const other of this.open.values()) if (other.windowId === tab.windowId) other.active = false;
    tab.active = true;
    for (const listener of this.activated) listener(id, tab.windowId);
  }

  /** Moves a tab to another window or position. */
  move(id: number, windowId: number, index: number): void {
    const tab = this.get(id);
    Object.assign(tab, { windowId, index });
    for (const listener of this.moved) listener({ ...tab });
  }

  /** Closes a tab, as the user would. */
  close(id: number): void {
    if (!this.open.delete(id)) throw new Error(`No tab ${id}`);
    for (const listener of this.removed) listener(id);
  }

  /** Gives every tab a new id, as a restart of Firefox does; returns the new id of each. */
  renumber(): Map<number, number> {
    const ids = new Map<number, number>();
    const tabs = [...this.open.values()];
    this.open.clear();
    this.nextId += 100;
    for (const tab of tabs) {
      ids.set(tab.id, this.nextId);
      this.open.set(this.nextId, { ...tab, id: this.nextId++ });
    }
    return ids;
  }

  private get(id: number): OpenTab {
    const tab = this.open.get(id);
    if (!tab) throw new Error(`No tab ${id}`);
    return tab;
  }
}

export class FakeTabListAdapter implements TabListAdapter {
  constructor(private readonly tabs: FakeTabList) {}

  async all(): Promise<OpenTab[]> {
    return [...this.tabs.open.values()].map((tab) => ({ ...tab }));
  }

  async create(details: NewTab): Promise<OpenTab> {
    if (this.tabs.failNextCreate) {
      this.tabs.failNextCreate = false;
      throw new Error("Illegal URL");
    }
    const tab = this.tabs.add(details.url ?? "about:newtab", details.containerId, "", details.windowId);
    const opened = this.tabs.open.get(tab.id)!;
    if (details.index !== undefined) opened.index = details.index;
    if (details.active) this.tabs.activate(opened.id);
    return { ...opened };
  }

  async remove(tabId: number): Promise<void> {
    this.tabs.close(tabId);
  }

  async navigate(tabId: number, url: string): Promise<void> {
    this.tabs.update(tabId, { url });
  }

  async activate(tabId: number): Promise<void> {
    this.tabs.activate(tabId);
  }

  async focusWindow(windowId: number): Promise<void> {
    this.tabs.focusedWindow = windowId;
  }

  async current(): Promise<OpenTab | undefined> {
    const tab = this.tabs.current === undefined ? undefined : this.tabs.open.get(this.tabs.current);
    return tab && { ...tab };
  }

  async reload(tabId: number): Promise<void> {
    this.tabs.reloaded.push(tabId);
  }

  onCreated(listener: (tab: OpenTab) => void): void {
    this.tabs.created.push(listener);
  }

  onUpdated(listener: (tab: OpenTab) => void): void {
    this.tabs.updated.push(listener);
  }

  onMoved(listener: (tab: OpenTab) => void): void {
    this.tabs.moved.push(listener);
  }

  onRemoved(listener: (tabId: number) => void): void {
    this.tabs.removed.push(listener);
  }

  onActivated(listener: (tabId: number, windowId: number) => void): void {
    this.tabs.activated.push(listener);
  }

  onLoaded(listener: (tabId: number) => void): void {
    this.tabs.loaded.push(listener);
  }
}
