import type { BrowserAdapter } from "../adapter";
import type { Spaces } from "../spaces/spaces";

export interface VisitedPage {
  url: string;
  title: string;
  time: number;
}

export interface VisitedOptions {
  shownName?: (tabId: number) => string | undefined;
  now?: () => number;
  cap?: number;
}

export class VisitedPages {
  constructor(
    _adapter: Pick<BrowserAdapter, "storage" | "visits">,
    _spaces: Spaces,
    _options: VisitedOptions = {},
  ) {}

  async start(): Promise<void> {}

  list(_spaceId: string): VisitedPage[] {
    return [];
  }

  async written(): Promise<void> {}
}
