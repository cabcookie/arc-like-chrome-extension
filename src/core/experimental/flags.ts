// Experimental flags (ARC-80, GENESIS.md requirement 13): every feature in the
// registry is off until the user turns on the one switch "Experimental
// features", which turns them all on at once, without a reload or a new
// install. The switch has its own key in storage.local, so it never races the
// other settings' writes.

import type { StorageAdapter } from "../adapter";
import { EXPERIMENTAL_FEATURES, type ExperimentalFeature } from "./features";

export const EXPERIMENTAL_KEY = "experimental";
export const EXPERIMENTAL_VERSION = 1;

interface StoredSwitch {
  version: typeof EXPERIMENTAL_VERSION;
  on: boolean;
}

export class ExperimentalFlags {
  private on = false;
  private readonly listeners: ((on: boolean) => void)[] = [];

  constructor(
    private readonly storage: StorageAdapter,
    private readonly registry: readonly ExperimentalFeature[] = EXPERIMENTAL_FEATURES,
  ) {}

  /** Reads the switch; a missing or unreadable value is off. */
  async start(): Promise<void> {
    const value = (await this.storage.get(EXPERIMENTAL_KEY)) as Partial<StoredSwitch> | undefined;
    this.on =
      typeof value === "object" && value !== null && value.version === EXPERIMENTAL_VERSION && value.on === true;
  }

  /** Whether the switch "Experimental features" is on. */
  switchedOn(): boolean {
    return this.on;
  }

  /** Whether a feature is on: only a feature in the registry, and only while the switch is on. */
  isOn(featureId: string): boolean {
    return this.on && this.registry.some((feature) => feature.id === featureId);
  }

  /** The experimental features, each with its one line on what it does. */
  features(): ExperimentalFeature[] {
    return this.registry.map((feature) => ({ ...feature }));
  }

  /** Turns the switch on or off at once, stores it, and tells the subscribers when it changed. */
  async setSwitch(on: boolean): Promise<void> {
    const changed = on !== this.on;
    this.on = on;
    const stored: StoredSwitch = { version: EXPERIMENTAL_VERSION, on };
    await this.storage.set(EXPERIMENTAL_KEY, stored);
    if (changed) for (const listener of this.listeners) listener(on);
  }

  /** Calls the listener with the new value whenever the switch changes. */
  onChange(listener: (on: boolean) => void): void {
    this.listeners.push(listener);
  }
}
