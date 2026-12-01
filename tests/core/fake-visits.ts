import type { PageVisit, VisitAdapter } from "../../src/core/visits/adapter";

/** The fake browser's finished page loads, as Firefox reports them when a tab's status becomes complete. */
export class FakeVisits {
  listeners: ((visit: PageVisit) => void)[] = [];

  /** A tab finishes loading a page; listeners hear of it. */
  load(visit: Partial<PageVisit> & Pick<PageVisit, "url" | "containerId">): void {
    const full: PageVisit = { tabId: 1, title: visit.url, private: false, ...visit };
    for (const listener of this.listeners) listener({ ...full });
  }
}

export class FakeVisitAdapter implements VisitAdapter {
  constructor(private readonly visits: FakeVisits) {}

  onVisited(listener: (visit: PageVisit) => void): void {
    this.visits.listeners.push(listener);
  }
}
