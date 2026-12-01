// Searching with Firefox's default engine (ARC-50), with the `search`
// permission the owner approved in ARC-34. search.query takes no engine: it
// always uses the one the user chose in Firefox, so the extension can neither
// pick nor change it, and Firefox, not the extension, loads the results page.

import type { SearchAdapter } from "../../core/adapter";
import { firefox } from "./firefox";

export class FirefoxSearch implements SearchAdapter {
  async query(tabId: number, text: string): Promise<void> {
    await firefox.search.query({ text, tabId });
  }

  async defaultEngine(): Promise<string | undefined> {
    return (await firefox.search.get()).find((engine) => engine.isDefault)?.name;
  }
}
