// Whether Firefox ran on since an earlier core stored tab ids (ARC-32). Tab
// ids last until Firefox restarts, so a stored id names the same tab only
// when Firefox did not restart. The core tells it from two signals, never
// from the ids themselves:
//
// - a marker in storage.session, which outlives a restart of the background
//   script but not a restart of Firefox or a reload of the extension;
// - the browser's start report, which says the extension was updated or
//   reloaded (Firefox ran on) or that Firefox started.
//
// Without either, the ids count as gone, and bindings match by URL as after
// a restart of Firefox.

import type { BrowserAdapter, StartReport } from "./adapter";

export const SESSION_MARKER_KEY = "running";

/** How long the core waits for a start report when storage.session holds no marker. */
const REPORT_WAIT_MS = 1000;

export class BrowserSession {
  private readonly report: Promise<StartReport | undefined>;

  /** Registers for the start report at once, so the report is not missed. */
  constructor(
    private readonly adapter: BrowserAdapter,
    { wait = REPORT_WAIT_MS }: { wait?: number } = {},
  ) {
    this.report = new Promise((resolve) => {
      const timer = setTimeout(() => resolve(undefined), wait);
      adapter.lifecycle.onStarted((report) => {
        clearTimeout(timer);
        resolve(report);
      });
    });
  }

  /**
   * Whether the tab ids an earlier core stored still name the same tabs, and
   * marks storage.session for the next start of the background script.
   */
  async tabIdsKept(): Promise<boolean> {
    const { session } = this.adapter;
    const marked = (await session.get(SESSION_MARKER_KEY)) !== undefined;
    const kept = marked || (await this.report) === "updated";
    await session.set(SESSION_MARKER_KEY, true);
    return kept;
  }
}
