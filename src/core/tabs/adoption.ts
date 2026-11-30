// Adoption: a tab that opens outside every Space, in the browser's default
// container, is reopened once in the active Space's container
// (GENESIS.md, requirement 9).

import type { BrowserAdapter } from "../adapter";
import type { Spaces } from "../spaces/spaces";

export class Adoption {
  constructor(
    private readonly adapter: BrowserAdapter,
    private readonly spaces: Spaces,
  ) {}

  /** Reads the setting. Call once, after the Spaces have started. */
  async start(): Promise<void> {}

  /** Whether adoption is on. */
  enabled(): boolean {
    return true;
  }

  /** Turns adoption on or off, and stores the setting. */
  async setEnabled(_on: boolean): Promise<void> {}
}
