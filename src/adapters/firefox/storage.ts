// The extension's storage.local.

import type { StorageAdapter } from "../../core/adapter";
import { firefox } from "./firefox";

export class FirefoxStorage implements StorageAdapter {
  async get(key: string): Promise<unknown> {
    const items = await firefox.storage.local.get(key);
    return items[key];
  }

  async set(key: string, value: unknown): Promise<void> {
    await firefox.storage.local.set({ [key]: value });
  }
}
