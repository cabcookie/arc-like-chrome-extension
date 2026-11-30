// Open tabs through Firefox's tabs API, for the temporary tabs and adoption.

import type { NewTab, OpenTab, TabListAdapter } from "../../core/tabs/adapter";

export class FirefoxTabList implements TabListAdapter {
  async all(): Promise<OpenTab[]> {
    return [];
  }

  async create(_details: NewTab): Promise<OpenTab> {
    throw new Error("Not built yet");
  }

  async remove(_tabId: number): Promise<void> {}

  onCreated(_listener: (tab: OpenTab) => void): void {}

  onUpdated(_listener: (tab: OpenTab) => void): void {}

  onMoved(_listener: (tab: OpenTab) => void): void {}

  onRemoved(_listener: (tabId: number) => void): void {}
}
