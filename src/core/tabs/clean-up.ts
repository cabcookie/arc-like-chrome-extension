// The clean-up of temporary tabs (ARC-81, requirement 11): a temporary tab in
// a Space that has not been used for the clean-up period closes, as Arc's
// archiving did. A bound tab, the active tab of any window, an audible tab and
// a tab outside every Space never close. Tabs close with tabs.remove, so they
// stay in Firefox's Recently Closed list; no bookmark is ever touched.
//
// When it runs is decided elsewhere (clean-up-trigger.ts); this only decides
// which tabs close.

import type { BrowserAdapter } from "../adapter";
import type { ExperimentalFlags } from "../experimental/flags";
import type { Spaces } from "../spaces/spaces";
import type { CleanUpPeriodSetting } from "./clean-up-period";
import type { BoundTabIds } from "./temporary";

export const CLEAN_UP_FEATURE = "temporary-tab-clean-up";

export class TemporaryTabCleanUp {
  constructor(
    private readonly adapter: BrowserAdapter,
    private readonly spaces: Spaces,
    private readonly bound: BoundTabIds,
    private readonly flags: ExperimentalFlags,
    private readonly period: CleanUpPeriodSetting,
  ) {}

  /** Closes every temporary tab unused for longer than the period, while the feature is on. */
  async run(): Promise<void> {
    const length = this.period.length();
    if (!this.flags.isOn(CLEAN_UP_FEATURE) || length === undefined) return;
    const oldest = Date.now() - length;
    const spaceContainers = new Set(this.spaces.list().map((space) => space.containerId));
    const stale = (await this.adapter.tabVisibility.all()).filter(
      (tab) =>
        tab.lastAccessed < oldest &&
        spaceContainers.has(tab.containerId) &&
        !tab.active &&
        !tab.audible &&
        !this.bound.has(tab.id),
    );
    for (const tab of stale) {
      // A tab the user closed meanwhile is gone already.
      await this.adapter.tabList.remove(tab.id).catch(() => undefined);
    }
  }
}
