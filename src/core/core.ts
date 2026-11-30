// The core: owns all state and answers the sidebar. It runs in the background
// script and reaches the browser only through a BrowserAdapter.

import type { BrowserAdapter } from "./adapter";
import { isCoreRequest, type CoreState } from "./messages";

export function startCore(adapter: BrowserAdapter): void {
  const state: CoreState = { name: "Browse-like-with-Arc" };

  adapter.onMessage((message) => {
    if (!isCoreRequest(message)) return undefined;
    return Promise.resolve(state);
  });
}
