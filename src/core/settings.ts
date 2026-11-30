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

/** Reads the settings; a missing or unreadable value takes its default. */
export async function readSettings(_storage: StorageAdapter): Promise<Settings> {
  return { ...DEFAULT_SETTINGS };
}

export async function writeSettings(_storage: StorageAdapter, _settings: Settings): Promise<void> {}
