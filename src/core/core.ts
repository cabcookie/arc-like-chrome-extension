// The core: owns all state and answers the sidebar. It runs in the background
// script and reaches the browser only through a BrowserAdapter.

import type { BrowserAdapter } from "./adapter";
import {
  isCoreRequest,
  isCreateSpaceRequest,
  isOpenEntryRequest,
  isPinnedTreeRequest,
  isTakeBackEntryRequest,
  type CoreState,
} from "./messages";
import { Pinned } from "./pinned/pinned";
import { Spaces } from "./spaces/spaces";

export interface Core {
  spaces: Spaces;
  pinned: Pinned;
}

/**
 * Starts the core. The message handler and the tab and bookmark listeners are
 * registered at once, so no event that wakes the background script is lost;
 * a message about Spaces or pinned entries waits until they have started. The
 * returned promise resolves once they have.
 */
export async function startCore(adapter: BrowserAdapter): Promise<Core> {
  const state: CoreState = { name: "Browse-like-with-Arc" };
  const spaces = new Spaces(adapter);
  const pinned = new Pinned(adapter, spaces);
  const ready = spaces.start().then(() => pinned.start());

  adapter.onMessage((message) => {
    if (isCoreRequest(message)) return Promise.resolve(state);
    if (isCreateSpaceRequest(message)) {
      return ready.then(() => spaces.create({ name: message.name, color: message.color }));
    }
    if (isPinnedTreeRequest(message)) return ready.then(async () => (await pinned.tree()) ?? null);
    if (isOpenEntryRequest(message)) return ready.then(() => pinned.open(message.entryId));
    if (isTakeBackEntryRequest(message)) return ready.then(() => pinned.takeBack(message.entryId));
    return undefined;
  });

  await ready;
  return { spaces, pinned };
}
