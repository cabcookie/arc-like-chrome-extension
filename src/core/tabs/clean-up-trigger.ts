// When the clean-up of temporary tabs runs (ARC-81). The extension has no
// `alarms` permission, so the clean-up runs when the core starts and on the
// tab events the core already hears, a tab activated or created, at most once
// a minute. While the browser is idle no event comes, so a tab can close later
// than its period by as long as the browser stays idle. Should the design
// (ARC-78) choose `alarms`, only this file changes.

import type { TabListAdapter } from "./adapter";

/** The least time between two runs of the clean-up, in milliseconds. */
export const CLEAN_UP_INTERVAL = 60 * 1000;

/**
 * Runs the clean-up once the core is ready, and again on every tab activated
 * or created, unless it ran less than a minute before.
 */
export function triggerCleanUp(tabList: TabListAdapter, ready: Promise<unknown>, run: () => Promise<void>): void {
  let last: number | undefined;
  const check = () => {
    const now = Date.now();
    if (last !== undefined && now - last < CLEAN_UP_INTERVAL) return;
    last = now;
    void ready.then(run).catch(() => undefined);
  };
  tabList.onActivated(check);
  tabList.onCreated(check);
  check();
}
