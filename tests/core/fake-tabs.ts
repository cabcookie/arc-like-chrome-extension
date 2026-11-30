import type { Tab, TabAdapter } from "../../src/core/adapter";
import type { FakeBrowser } from "./fake-browser";

/** The fake browser's open tabs, with the one that has focus. */
export class FakeTabs {
  open = new Map<number, Tab>();
  focused: number | undefined;
  removedListeners: ((tabId: number) => void)[] = [];
  private nextId = 1;

  constructor(private readonly browser: FakeBrowser) {}

  /** Opens a tab, as the user or the extension would. */
  add(url: string, containerId: string): Tab {
    if (containerId !== "firefox-default" && !this.browser.containers.has(containerId)) {
      throw new Error(`No container ${containerId}`);
    }
    const tab: Tab = { id: this.nextId++, windowId: 1, containerId, url };
    this.open.set(tab.id, tab);
    return { ...tab };
  }

  /** Closes a tab, as the user would with Cmd+W. */
  close(id: number): void {
    if (!this.open.delete(id)) throw new Error(`No tab ${id}`);
    if (this.focused === id) this.focused = undefined;
    for (const listener of this.removedListeners) listener(id);
  }

  /** Each tab gets a new id, as after a restart of Firefox; listeners are gone. */
  restart(): void {
    const tabs = [...this.open.values()];
    this.open.clear();
    this.removedListeners = [];
    this.nextId += 100;
    for (const tab of tabs) {
      const id = this.nextId++;
      this.open.set(id, { ...tab, id });
    }
  }
}

export class FakeTabAdapter implements TabAdapter {
  constructor(private readonly browser: FakeBrowser) {}

  async open(url: string, containerId: string): Promise<Tab> {
    return this.browser.tabs.add(url, containerId);
  }

  async focus(tab: Tab): Promise<void> {
    if (!this.browser.tabs.open.has(tab.id)) throw new Error(`No tab ${tab.id}`);
    this.browser.tabs.focused = tab.id;
  }

  async get(id: number): Promise<Tab | undefined> {
    const tab = this.browser.tabs.open.get(id);
    return tab && { ...tab };
  }

  async all(): Promise<Tab[]> {
    return [...this.browser.tabs.open.values()].map((tab) => ({ ...tab }));
  }

  onRemoved(listener: (tabId: number) => void): void {
    this.browser.tabs.removedListeners.push(listener);
  }
}
