// The part of the browser adapter that reports pages a tab finished loading,
// for each Space's list of visited pages (requirement 10, ARC-52). The core
// never reads the browser's history.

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

export interface VisitAdapter {
  /** Registers a listener for every page a tab finished loading. */
  onVisited(listener: (visit: PageVisit) => void): void;
}
