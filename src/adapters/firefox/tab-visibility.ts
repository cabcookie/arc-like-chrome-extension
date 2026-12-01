// Hiding tabs through Firefox's tabs API, which the tabHide permission allows
// (ARC-16). Firefox skips the active tab of a window, and shows every tab an
// extension hid again when the extension is disabled or removed.

import type { TabVisibilityAdapter, VisibleTab } from "../../core/tabs/adapter";
import { firefox, type FirefoxTab } from "./firefox";

/** Firefox's default container, for a tab that names none. */
const DEFAULT_CONTAINER = "firefox-default";

const toVisibleTab = (tab: FirefoxTab): VisibleTab => ({
  id: tab.id ?? -1,
  windowId: tab.windowId ?? -1,
  containerId: tab.cookieStoreId ?? DEFAULT_CONTAINER,
  url: tab.url,
  hidden: tab.hidden ?? false,
  lastAccessed: tab.lastAccessed ?? 0,
  active: tab.active ?? false,
  audible: tab.audible ?? false,
  pinned: tab.pinned ?? false,
});

export class FirefoxTabVisibility implements TabVisibilityAdapter {
  async all(): Promise<VisibleTab[]> {
    return (await firefox.tabs.query({})).map(toVisibleTab);
  }

  async hide(tabIds: number[]): Promise<void> {
    await firefox.tabs.hide(tabIds);
  }

  async show(tabIds: number[]): Promise<void> {
    await firefox.tabs.show(tabIds);
  }
}
