import type { PageVisit, TabFavicon, VisitAdapter } from "../../src/core/visits/adapter";

/** The fake browser's finished page loads and favicon changes, as Firefox reports them through tabs.onUpdated. */
export class FakeVisits {
  listeners: ((visit: PageVisit) => void)[] = [];
  faviconListeners: ((change: TabFavicon) => void)[] = [];

  /** A tab finishes loading a page; listeners hear of it. */
  load(visit: Partial<PageVisit> & Pick<PageVisit, "url" | "containerId">): void {
    const full: PageVisit = { tabId: 1, title: visit.url, private: false, ...visit };
    for (const listener of this.listeners) listener({ ...full });
  }

  /** A tab's favicon changes while it shows the page at `url`; listeners hear of it. */
  favicon(change: Partial<TabFavicon> & Pick<TabFavicon, "url" | "containerId" | "favIconUrl">): void {
    const full: TabFavicon = { tabId: 1, private: false, ...change };
    for (const listener of this.faviconListeners) listener({ ...full });
  }
}

export class FakeVisitAdapter implements VisitAdapter {
  constructor(private readonly visits: FakeVisits) {}

  onVisited(listener: (visit: PageVisit) => void): void {
    this.visits.listeners.push(listener);
  }

  onFavicon(listener: (change: TabFavicon) => void): void {
    this.visits.faviconListeners.push(listener);
  }
}
