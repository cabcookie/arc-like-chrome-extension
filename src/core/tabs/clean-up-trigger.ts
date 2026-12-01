// When the clean-up of temporary tabs runs (ARC-81). The extension has no
// `alarms` permission, so the clean-up runs when the core starts, on the tab
// events the core hears (a tab activated, created or done loading) and when
// its setting or the experimental switch changes, at most once a minute. While the browser is idle no event comes, so a tab can close later
// than its period by as long as the browser stays idle. Should the design
// (ARC-78) choose `alarms`, only this file changes.

import type { TabListAdapter } from "./adapter";

/** The least time between two runs of the clean-up, in milliseconds. */
export const CLEAN_UP_INTERVAL = 60 * 1000;

/** The events besides the tab events after which the clean-up runs. */
export interface CleanUpEvents {
  tabList: TabListAdapter;
  /** Registers a listener for every change of the period or of the experimental switch. */
  onSettingChange(listener: () => void): void;
}

/**
 * Runs the clean-up once the core is ready, and again on every event, unless
 * it ran less than a minute before.
 */
export function triggerCleanUp(events: CleanUpEvents, ready: Promise<unknown>, run: () => Promise<void>): void {
  let last: number | undefined;
  const check = () => {
    const now = Date.now();
    if (last !== undefined && now - last < CLEAN_UP_INTERVAL) return;
    last = now;
    void ready.then(run).catch(() => undefined);
  };
  events.tabList.onActivated(check);
  events.tabList.onCreated(check);
  events.tabList.onLoaded(check);
  events.onSettingChange(check);
  check();
}
