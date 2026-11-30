// Images the background script decodes and draws itself (ARC-71).

import type { ImageAdapter } from "../../core/adapter";

export class FirefoxImages implements ImageAdapter {
  async scaleDown(): Promise<string | undefined> {
    return undefined;
  }
}
