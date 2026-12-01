// The clean-up period (ARC-81, requirement 11): how long a temporary tab may go
// unused before it closes, or off, and since when the clean-up has been in
// effect. It has its own key in storage.local, as the experimental switch has
// (ARC-80), so it never races the other settings' writes.
//
// A tab's period never counts from before the clean-up took effect (design
// proposal part 5, ARC-78), so turning it on never closes a heap of tabs at
// once. It takes effect at the first start of the version that brings it, when
// the period is turned on or shortened, and when the experimental switch turns
// on (takeEffectNow).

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
  /** When the clean-up took effect, in milliseconds since the epoch. */
  effectiveSince: number;
}

export class CleanUpPeriodSetting {
  private value: CleanUpPeriod = DEFAULT_CLEAN_UP_PERIOD;
  private since = 0;
  private readonly listeners: (() => void)[] = [];

  constructor(private readonly storage: StorageAdapter) {}

  /**
   * Reads the period and the moment the clean-up took effect. A missing or
   * unreadable value is the default, 7 days, in effect from now, and is stored.
   */
  async start(): Promise<void> {
    const stored = (await this.storage.get(CLEAN_UP_KEY)) as Partial<StoredPeriod> | undefined;
    const readable =
      typeof stored === "object" &&
      stored !== null &&
      stored.version === CLEAN_UP_VERSION &&
      isCleanUpPeriod(stored.period) &&
      typeof stored.effectiveSince === "number";
    if (readable) {
      this.value = stored.period!;
      this.since = stored.effectiveSince!;
      return;
    }
    this.value = DEFAULT_CLEAN_UP_PERIOD;
    this.since = Date.now();
    await this.save();
  }

  period(): CleanUpPeriod {
    return this.value;
  }

  /** How long a temporary tab may go unused, in milliseconds, or undefined when the clean-up is off. */
  length(): number | undefined {
    return CLEAN_UP_PERIODS[this.value];
  }

  /** When the clean-up took effect: no tab counts as unused from before it. */
  effectiveSince(): number {
    return this.since;
  }

  /**
   * Changes the period at once and stores it. A period turned on or shortened
   * takes effect now; a longer one keeps the moment it took effect before.
   */
  async setPeriod(period: CleanUpPeriod): Promise<void> {
    const before = this.length();
    const after = CLEAN_UP_PERIODS[period];
    this.value = period;
    if (after !== undefined && (before === undefined || after < before)) this.since = Date.now();
    await this.save();
    for (const listener of this.listeners) listener();
  }

  /**
   * Changes the period and makes it take effect now, whether it is longer or
   * shorter, as an import of a settings file does (ARC-114, choice 53).
   */
  async startAgain(period: CleanUpPeriod): Promise<void> {
    this.value = period;
    this.since = Date.now();
    await this.save();
    for (const listener of this.listeners) listener();
  }

  /** Makes the clean-up take effect now, as when the experimental switch turns on. */
  async takeEffectNow(): Promise<void> {
    this.since = Date.now();
    await this.save();
  }

  /** Calls the listener whenever the period changes. */
  onChange(listener: () => void): void {
    this.listeners.push(listener);
  }

  private async save(): Promise<void> {
    const stored: StoredPeriod = { version: CLEAN_UP_VERSION, period: this.value, effectiveSince: this.since };
    await this.storage.set(CLEAN_UP_KEY, stored);
  }
}
