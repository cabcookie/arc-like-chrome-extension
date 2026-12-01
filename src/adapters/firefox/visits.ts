// Pages a tab finished loading, and favicons a tab shows later, through
// Firefox's tabs.onUpdated, for each Space's list of visited pages (ARC-79,
// ARC-101). Firefox's history is never read.

import type { PageVisit, TabFavicon, VisitAdapter } from "../../core/visits/adapter";
import { firefox, type FirefoxTab } from "./firefox";

/** Firefox's default cookie store: a tab outside every container. */
const DEFAULT_CONTAINER = "firefox-default";

type UpdatedTab = FirefoxTab & { status?: string; favIconUrl?: string };

interface UpdatedEvent<P extends "status" | "favIconUrl"> {
  addListener(
    listener: (tabId: number, changes: { [K in P]?: string }, tab: UpdatedTab) => void,
    filter: { properties: [P] },
  ): void;
}

const onUpdated = <P extends "status" | "favIconUrl">(): UpdatedEvent<P> =>
  (firefox.tabs as unknown as { onUpdated: UpdatedEvent<P> }).onUpdated;

const containerOf = (tab: UpdatedTab): string | undefined =>
  tab.cookieStoreId === undefined || tab.cookieStoreId === DEFAULT_CONTAINER ? undefined : tab.cookieStoreId;

export class FirefoxVisits implements VisitAdapter {
  onVisited(listener: (visit: PageVisit) => void): void {
    onUpdated<"status">().addListener(
      (tabId, changes, tab) => {
        if (changes.status !== "complete" || tab.url === undefined) return;
        listener({
          tabId,
          containerId: containerOf(tab),
          url: tab.url,
          title: tab.title ?? "",
          private: tab.incognito === true,
          ...(tab.favIconUrl === undefined ? {} : { favIconUrl: tab.favIconUrl }),
        });
      },
      { properties: ["status"] },
    );
  }

  onFavicon(listener: (change: TabFavicon) => void): void {
    onUpdated<"favIconUrl">().addListener(
      (tabId, changes, tab) => {
        if (changes.favIconUrl === undefined || tab.url === undefined) return;
        listener({
          tabId,
          containerId: containerOf(tab),
          url: tab.url,
          private: tab.incognito === true,
          favIconUrl: changes.favIconUrl,
        });
      },
      { properties: ["favIconUrl"] },
    );
  }
}
