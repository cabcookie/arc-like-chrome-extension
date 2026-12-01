// The clean-up of temporary tabs (ARC-81, requirement 11): a temporary tab in
// a Space that has not been used for the clean-up period closes, as Arc's
// archiving did. These never close: a bound tab, the active tab of any window,
// an audible tab, a tab the user pinned with Firefox's own pinning, and a tab
// outside every Space. Tabs close with tabs.remove, so they stay in Firefox's
// Recently Closed list; no bookmark is ever touched. A tab counts as used no
// earlier than the moment the clean-up took effect.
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
  ) {
    // Turning the switch on is turning the clean-up on: its period starts now.
    flags.onChange((on) => {
      if (on) void period.takeEffectNow();
    });
  }

  /** Closes every temporary tab unused for longer than the period, while the feature is on. */
  async run(): Promise<void> {
    const length = this.period.length();
    if (!this.flags.isOn(CLEAN_UP_FEATURE) || length === undefined) return;
    const oldest = Date.now() - length;
    const since = this.period.effectiveSince();
    const spaceContainers = new Set(this.spaces.list().map((space) => space.containerId));
    const stale = (await this.adapter.tabVisibility.all()).filter(
      (tab) =>
        Math.max(tab.lastAccessed, since) < oldest &&
        spaceContainers.has(tab.containerId) &&
        !tab.active &&
        !tab.audible &&
        !tab.pinned &&
        !this.bound.has(tab.id),
    );
    for (const tab of stale) {
      // A tab the user closed meanwhile is gone already.
      await this.adapter.tabList.remove(tab.id).catch(() => undefined);
    }
  }
}
