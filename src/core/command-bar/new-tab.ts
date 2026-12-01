// The extension's new tab page in the core (ARC-95, choice 29). The manifest
// makes it Firefox's new tab page for good, so ⌘T opens it while the command
// bar is off too: the page then stays empty. Which address a new tab of a
// Space opens with decides who gets the keyboard: Firefox gives it to its
// address bar on a tab opened without an address, and leaves it to the page
// on a tab opened with the page's own address (`ext-tabs.js` in Firefox 161).

import type { BrowserAdapter } from "../adapter";

/** The extension's new tab page, as adoption and the sidebar's New tab row open it. */
export interface NewTabAddress {
  /** Whether the address is the extension's new tab page. */
  is(url: string): boolean;
  /**
   * The address a new tab of a Space opens with: the page's own while the
   * command bar is on, so its field gets the keyboard; none while it is off,
   * so Firefox shows the same page and gives its address bar the keyboard.
   */
  opening(): string | undefined;
}

/** The new tab page at the address, opened with it while `commandBarOn` says so. */
export function newTabAddress(page: string, commandBarOn: () => boolean): NewTabAddress {
  return {
    is: (url) => url === page,
    opening: () => (commandBarOn() ? page : undefined),
  };
}

/** No page of the extension's own: only the browser's new tab page counts. */
export const NO_NEW_TAB_PAGE: NewTabAddress = { is: () => false, opening: () => undefined };

/**
 * Closes the new tab page's tab on Esc, and Firefox shows the tab before it;
 * a tab that is the only one its window shows stays, since Firefox would show
 * a hidden tab of another Space in its place or close the window.
 */
export async function closeNewTab(
  adapter: Pick<BrowserAdapter, "tabList" | "tabVisibility">,
  tabId: number,
): Promise<{ closed: boolean }> {
  const tabs = await adapter.tabVisibility.all();
  const tab = tabs.find((t) => t.id === tabId);
  if (!tab) return { closed: false };
  const shown = tabs.filter((t) => t.windowId === tab.windowId && !t.hidden);
  if (shown.length < 2) return { closed: false };
  await adapter.tabList.remove(tabId);
  return { closed: true };
}
