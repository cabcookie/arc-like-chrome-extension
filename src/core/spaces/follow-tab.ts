// A tab of another Space that Firefox selects brings its Space along
// (ARC-107). Firefox itself can select a tab the core hid: on quit, it
// selects the tab whose page asks "Leave page?" and shows it again (ARC-90).
// The core then switches to that tab's Space, as the user's own switch does,
// so the sidebar shows the Space of the tab in view and the other Spaces'
// tabs are hidden. A switch or deletion of the core's own selects tabs too;
// those never start another switch.

import type { BrowserAdapter } from "../adapter";
import type { Spaces } from "./spaces";

/**
 * Registers the listener at once, so no event is lost; an event that comes
 * before the core has started is handled after `ready`. `switched` runs after
 * every switch the listener makes.
 */
export function followSelectedTabs(
  adapter: BrowserAdapter,
  spaces: Spaces,
  ready: Promise<unknown>,
  switched: () => void,
): void {
  const follow = async (tabId: number) => {
    if (spaces.switching()) return;
    const tab = (await adapter.tabVisibility.all()).find((t) => t.id === tabId);
    // A tab that is no longer the selected one was left behind, for example by the user's own switch.
    if (!tab?.active || spaces.switching()) return;
    const space = spaces.list().find((s) => s.containerId === tab.containerId);
    if (!space || space.id === spaces.active()?.id) return;
    await spaces.switchTo(space.id);
    switched();
  };
  adapter.tabList.onActivated((tabId) => {
    void ready.then(() => follow(tabId)).catch(() => undefined);
  });
}
