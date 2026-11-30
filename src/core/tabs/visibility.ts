// Hides the tabs of every Space but the active one, so Firefox's "Ctrl+Tab
// cycles through tabs in recently used order", which skips hidden tabs, stays
// inside the active Space (requirement 8, ARC-16).

import type { BrowserAdapter } from "../adapter";
import type { Space } from "../spaces/stored";
import type { SpaceObserver, Spaces } from "../spaces/spaces";
import type { VisibleTab } from "./adapter";

export class SpaceTabVisibility implements SpaceObserver {
  constructor(
    private readonly adapter: BrowserAdapter,
    private readonly spaces: Spaces,
  ) {
    spaces.observe(this);
  }

  /** Shows the active Space's tabs and hides every other Space's. Call once, after the Spaces have started. */
  async start(): Promise<void> {
    const space = this.spaces.active();
    if (!space) return;
    const tabs = await this.adapter.tabVisibility.all();
    await this.show(tabs, space);
    await this.hideOthers(tabs, space);
  }

  /**
   * Shows the Space's tabs, focuses the one the user last used there (or opens
   * a new tab in its container when it has none), and only then hides the
   * other Spaces' tabs: the browser cannot hide the active tab.
   */
  async activated(space: Space): Promise<void> {
    const tabs = await this.adapter.tabVisibility.all();
    await this.show(tabs, space);
    const lastUsed = tabs
      .filter((tab) => tab.containerId === space.containerId)
      .reduce<VisibleTab | undefined>((last, tab) => (!last || tab.lastAccessed > last.lastAccessed ? tab : last), undefined);
    if (lastUsed) await this.adapter.tabs.focus(lastUsed);
    else await this.adapter.tabList.create({ containerId: space.containerId, active: true });
    await this.hideOthers(tabs, space);
  }

  /** Shows the Space's tabs, so none is left hidden once its container goes. */
  async deleting(space: Space): Promise<void> {
    await this.show(await this.adapter.tabVisibility.all(), space);
  }

  private async show(tabs: VisibleTab[], space: Space): Promise<void> {
    const ids = tabs.filter((tab) => tab.hidden && tab.containerId === space.containerId).map((tab) => tab.id);
    if (ids.length > 0) await this.adapter.tabVisibility.show(ids);
  }

  /** Hides the tabs of every other Space; tabs outside every Space stay as they are. */
  private async hideOthers(tabs: VisibleTab[], active: Space): Promise<void> {
    const others = new Set(
      this.spaces
        .list()
        .filter((space) => space.id !== active.id)
        .map((space) => space.containerId),
    );
    const ids = tabs.filter((tab) => !tab.hidden && others.has(tab.containerId)).map((tab) => tab.id);
    if (ids.length > 0) await this.adapter.tabVisibility.hide(ids);
  }
}
