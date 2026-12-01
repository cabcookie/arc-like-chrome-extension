// Pages a tab finished loading, through Firefox's tabs.onUpdated, for each
// Space's list of visited pages (ARC-79). Firefox's history is never read.

import type { PageVisit, VisitAdapter } from "../../core/visits/adapter";
import { firefox, type FirefoxTab } from "./firefox";

/** Firefox's default cookie store: a tab outside every container. */
const DEFAULT_CONTAINER = "firefox-default";

interface StatusEvent {
  addListener(
    listener: (tabId: number, changes: { status?: string }, tab: FirefoxTab & { status?: string; favIconUrl?: string }) => void,
    filter: { properties: ["status"] },
  ): void;
}

export class FirefoxVisits implements VisitAdapter {
  onVisited(listener: (visit: PageVisit) => void): void {
    const { onUpdated } = firefox.tabs as unknown as { onUpdated: StatusEvent };
    onUpdated.addListener(
      (tabId, changes, tab) => {
        if (changes.status !== "complete" || tab.url === undefined) return;
        listener({
          tabId,
          containerId:
            tab.cookieStoreId === undefined || tab.cookieStoreId === DEFAULT_CONTAINER ? undefined : tab.cookieStoreId,
          url: tab.url,
          title: tab.title ?? "",
          private: tab.incognito === true,
          ...(tab.favIconUrl === undefined ? {} : { favIconUrl: tab.favIconUrl }),
        });
      },
      { properties: ["status"] },
    );
  }
}
