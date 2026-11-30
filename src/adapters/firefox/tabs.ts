// Tabs through Firefox's tabs and windows APIs.

import type { Tab, TabAdapter } from "../../core/adapter";
import { firefox, type FirefoxTab } from "./firefox";

/** Firefox's default container, for a tab that names none. */
const DEFAULT_CONTAINER = "firefox-default";

const toTab = (tab: FirefoxTab): Tab => ({
  id: tab.id ?? -1,
  windowId: tab.windowId ?? -1,
  containerId: tab.cookieStoreId ?? DEFAULT_CONTAINER,
  url: tab.url,
});

export class FirefoxTabs implements TabAdapter {
  async open(url: string, containerId: string): Promise<Tab> {
    return toTab(await firefox.tabs.create({ url, cookieStoreId: containerId, active: true }));
  }

  async focus(tab: Tab): Promise<void> {
    await firefox.tabs.update(tab.id, { active: true });
    await firefox.windows.update(tab.windowId, { focused: true });
  }

  async get(id: number): Promise<Tab | undefined> {
    // get() rejects for an id that names no open tab.
    return firefox.tabs.get(id).then(toTab, () => undefined);
  }

  async all(): Promise<Tab[]> {
    return (await firefox.tabs.query({})).map(toTab);
  }

  onRemoved(listener: (tabId: number) => void): void {
    firefox.tabs.onRemoved.addListener((tabId) => listener(tabId));
  }
}
