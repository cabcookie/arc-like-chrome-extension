// The extension's storage areas: storage.local, and storage.session, which
// Firefox clears when it restarts and when the extension reloads or updates.

import type { StorageAdapter } from "../../core/adapter";
import { firefox } from "./firefox";

export class FirefoxStorage implements StorageAdapter {
  constructor(private readonly area: "local" | "session" = "local") {}

  async get(key: string): Promise<unknown> {
    const items = await firefox.storage[this.area].get(key);
    return items[key];
  }

  async set(key: string, value: unknown): Promise<void> {
    await firefox.storage[this.area].set({ [key]: value });
  }

  async remove(key: string): Promise<void> {
    await firefox.storage[this.area].remove(key);
  }
}
