// The user's settings in storage.local: one key, written whole after every
// change, read once at start.

import type { StorageAdapter } from "./adapter";

export const SETTINGS_KEY = "settings";
export const SETTINGS_VERSION = 1;

export interface Settings {
  /** Whether tabs that open outside every Space are adopted by the active Space. */
  adoptTabs: boolean;
}

export const DEFAULT_SETTINGS: Settings = { adoptTabs: true };

interface StoredSettings extends Settings {
  version: typeof SETTINGS_VERSION;
}

/** Reads the settings; a missing or unreadable value takes its default. */
export async function readSettings(storage: StorageAdapter): Promise<Settings> {
  const value = (await storage.get(SETTINGS_KEY)) as Partial<StoredSettings> | undefined;
  if (typeof value !== "object" || value === null || value.version !== SETTINGS_VERSION) {
    return { ...DEFAULT_SETTINGS };
  }
  return {
    adoptTabs: typeof value.adoptTabs === "boolean" ? value.adoptTabs : DEFAULT_SETTINGS.adoptTabs,
  };
}

export async function writeSettings(storage: StorageAdapter, settings: Settings): Promise<void> {
  const stored: StoredSettings = { version: SETTINGS_VERSION, ...settings };
  await storage.set(SETTINGS_KEY, stored);
}
