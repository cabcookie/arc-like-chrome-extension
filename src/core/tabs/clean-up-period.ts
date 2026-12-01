// The clean-up period (ARC-81, requirement 11): how long a temporary tab may go
// unused before it closes, or off. It has its own key in storage.local, as the
// experimental switch has (ARC-80), so it never races the other settings' writes.

import type { StorageAdapter } from "../adapter";

export const CLEAN_UP_KEY = "cleanUp";
export const CLEAN_UP_VERSION = 1;

const HOUR = 60 * 60 * 1000;

/** Each period the user can choose, with its length in milliseconds; off has none. */
export const CLEAN_UP_PERIODS = {
  "12h": 12 * HOUR,
  "24h": 24 * HOUR,
  "7d": 7 * 24 * HOUR,
  off: undefined,
} as const;

export type CleanUpPeriod = keyof typeof CLEAN_UP_PERIODS;

export const DEFAULT_CLEAN_UP_PERIOD: CleanUpPeriod = "7d";

export const isCleanUpPeriod = (value: unknown): value is CleanUpPeriod =>
  typeof value === "string" && Object.hasOwn(CLEAN_UP_PERIODS, value);

interface StoredPeriod {
  version: typeof CLEAN_UP_VERSION;
  period: CleanUpPeriod;
}

export class CleanUpPeriodSetting {
  private value: CleanUpPeriod = DEFAULT_CLEAN_UP_PERIOD;

  constructor(private readonly storage: StorageAdapter) {}

  /** Reads the period; a missing or unreadable value is the default, 7 days. */
  async start(): Promise<void> {
    const stored = (await this.storage.get(CLEAN_UP_KEY)) as Partial<StoredPeriod> | undefined;
    const readable =
      typeof stored === "object" && stored !== null && stored.version === CLEAN_UP_VERSION && isCleanUpPeriod(stored.period);
    this.value = readable ? stored.period! : DEFAULT_CLEAN_UP_PERIOD;
  }

  period(): CleanUpPeriod {
    return this.value;
  }

  /** How long a temporary tab may go unused, in milliseconds, or undefined when the clean-up is off. */
  length(): number | undefined {
    return CLEAN_UP_PERIODS[this.value];
  }

  /** Changes the period at once and stores it. */
  async setPeriod(period: CleanUpPeriod): Promise<void> {
    this.value = period;
    const stored: StoredPeriod = { version: CLEAN_UP_VERSION, period };
    await this.storage.set(CLEAN_UP_KEY, stored);
  }
}
