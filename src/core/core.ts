// The core: owns all state and answers the sidebar. It runs in the background
// script and reaches the browser only through a BrowserAdapter.

import type { BrowserAdapter } from "./adapter";
import { isCoreRequest, isCreateSpaceRequest, type CoreState } from "./messages";
import { Spaces } from "./spaces/spaces";

export interface Core {
  spaces: Spaces;
}

/**
 * Starts the core. The message handler is registered at once, so no message
 * that wakes the background script is lost; a message about Spaces waits
 * until they have started. The returned promise resolves once they have.
 */
export async function startCore(adapter: BrowserAdapter): Promise<Core> {
  const state: CoreState = { name: "Browse-like-with-Arc" };
  const spaces = new Spaces(adapter);
  const ready = spaces.start();

  adapter.onMessage((message) => {
    if (isCoreRequest(message)) return Promise.resolve(state);
    if (isCreateSpaceRequest(message)) {
      return ready.then(() => spaces.create({ name: message.name, color: message.color }));
    }
    return undefined;
  });

  await ready;
  return { spaces };
}
