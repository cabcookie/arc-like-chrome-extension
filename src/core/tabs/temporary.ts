// Temporary tabs in the core: every tab in the active Space's container that
// is not a bound tab (GENESIS.md, requirement 2).

import type { BrowserAdapter } from "../adapter";
import type { Spaces } from "../spaces/spaces";

/** A temporary tab, as the sidebar lists it. */
export interface TemporaryTab {
  id: number;
  title: string;
  url: string;
  favIconUrl: string | undefined;
}

/** The bound tabs, which pinned entries own; every other tab is temporary. */
export interface BoundTabIds {
  has(tabId: number): boolean;
}

/** No tab is bound: what the core passes until pinned entries bind tabs. */
export const NO_BOUND_TABS: BoundTabIds = { has: () => false };

export class TemporaryTabs {
  constructor(
    private readonly adapter: BrowserAdapter,
    private readonly spaces: Spaces,
    private readonly bound: BoundTabIds = NO_BOUND_TABS,
  ) {}

  /** Reads the open tabs. Call once, after the Spaces have started. */
  async start(): Promise<void> {}

  /** The active Space's temporary tabs, newest first. */
  list(): TemporaryTab[] {
    return [];
  }
}
