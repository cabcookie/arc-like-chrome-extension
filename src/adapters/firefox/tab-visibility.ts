// Hiding tabs through Firefox's tabs API, which the tabHide permission allows
// (ARC-16). Firefox skips the active tab of a window, and shows every tab an
// extension hid again when the extension is disabled or removed.

import { browser } from "wxt/browser";
import type { TabVisibilityAdapter, VisibleTab } from "../../core/tabs/adapter";

/** Firefox's default container, for a tab that names none. */
const DEFAULT_CONTAINER = "firefox-default";

/** A tab as Firefox's tabs API gives it; fields are missing without permission. */
interface FirefoxTab {
  id?: number;
  windowId?: number;
  cookieStoreId?: string;
  url?: string;
  hidden?: boolean;
  lastAccessed?: number;
}

/** The part of Firefox's tabs API this file uses, typed as Firefox documents it. */
interface FirefoxTabsApi {
  query(filter: Record<string, never>): Promise<FirefoxTab[]>;
  hide(tabIds: number[]): Promise<number[]>;
  show(tabIds: number[]): Promise<void>;
}

const tabs = (browser as unknown as { tabs: FirefoxTabsApi }).tabs;

const toVisibleTab = (tab: FirefoxTab): VisibleTab => ({
  id: tab.id ?? -1,
  windowId: tab.windowId ?? -1,
  containerId: tab.cookieStoreId ?? DEFAULT_CONTAINER,
  url: tab.url,
  hidden: tab.hidden ?? false,
  lastAccessed: tab.lastAccessed ?? 0,
});

export class FirefoxTabVisibility implements TabVisibilityAdapter {
  async all(): Promise<VisibleTab[]> {
    return (await tabs.query({})).map(toVisibleTab);
  }

  async hide(tabIds: number[]): Promise<void> {
    await tabs.hide(tabIds);
  }

  async show(tabIds: number[]): Promise<void> {
    await tabs.show(tabIds);
  }
}
