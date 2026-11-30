// Tabs through Firefox's tabs and windows APIs.

import type { Tab, TabAdapter } from "../../core/adapter";

export class FirefoxTabs implements TabAdapter {
  async open(url: string, containerId: string): Promise<Tab> {
    void url, containerId;
    throw new Error("Not built yet");
  }

  async focus(tab: Tab): Promise<void> {
    void tab;
    throw new Error("Not built yet");
  }

  async get(id: number): Promise<Tab | undefined> {
    void id;
    throw new Error("Not built yet");
  }

  async all(): Promise<Tab[]> {
    throw new Error("Not built yet");
  }

  onRemoved(listener: (tabId: number) => void): void {
    void listener;
  }
}
