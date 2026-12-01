// The part of the browser adapter that reports pages a tab finished loading,
// and favicons a tab shows later, for each Space's list of visited pages
// (requirement 10, ARC-52). The core never reads the browser's history.

/** A page a tab finished loading. */
export interface PageVisit {
  tabId: number;
  /**
   * The container the tab is in (Firefox's `cookieStoreId`), or undefined when
   * it is in the browser's default store, outside every container.
   */
  containerId: string | undefined;
  url: string;
  title: string;
  /** Whether the tab is in a private window. */
  private: boolean;
  /** The favicon the tab showed when the page finished loading, if any (ARC-100). */
  favIconUrl?: string;
}

/** A tab's new favicon, with the page the tab shows when it changed (ARC-101). */
export interface TabFavicon {
  tabId: number;
  /** As in PageVisit: the tab's container, or undefined outside every container. */
  containerId: string | undefined;
  url: string;
  /** Whether the tab is in a private window. */
  private: boolean;
  favIconUrl: string;
}

export interface VisitAdapter {
  /** Registers a listener for every page a tab finished loading. */
  onVisited(listener: (visit: PageVisit) => void): void;
  /** Registers a listener for every favicon a tab starts to show. */
  onFavicon(listener: (change: TabFavicon) => void): void;
}
