// The core: owns all state and answers the sidebar. It runs in the background
// script and reaches the browser only through a BrowserAdapter.

import type { BrowserAdapter } from "./adapter";
import { isCoreRequest, type CoreState } from "./messages";
import { Spaces } from "./spaces/spaces";

export interface Core {
  spaces: Spaces;
}

/**
 * Starts the core. The message handler is registered at once, so no message
 * that wakes the background script is lost; the Spaces are ready when the
 * returned promise resolves.
 */
export async function startCore(adapter: BrowserAdapter): Promise<Core> {
  const state: CoreState = { name: "Browse-like-with-Arc" };

  adapter.onMessage((message) => {
    if (!isCoreRequest(message)) return undefined;
    return Promise.resolve(state);
  });

  const spaces = new Spaces(adapter);
  await spaces.start();
  return { spaces };
}
