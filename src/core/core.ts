// The core: owns all state and answers the sidebar. It runs in the background
// script and reaches the browser only through a BrowserAdapter.

import type { BrowserAdapter } from "./adapter";
import { isCoreRequest, isCreateSpaceRequest, type CoreState } from "./messages";
import { Spaces } from "./spaces/spaces";
import { Adoption } from "./tabs/adoption";
import { isOpenTemporaryTabRequest, isTemporaryTabsRequest } from "./tabs/messages";
import { NO_BOUND_TABS, TemporaryTabs, type BoundTabIds } from "./tabs/temporary";

export interface Core {
  spaces: Spaces;
  temporaryTabs: TemporaryTabs;
  adoption: Adoption;
}

export interface CoreOptions {
  /** The bound tabs, which are left out of the temporary tabs. */
  boundTabs?: BoundTabIds;
}

/**
 * Starts the core. The message handler and the tab listeners are registered
 * at once, so no event that wakes the background script is lost; a message
 * waits until the parts it needs have started. The returned promise resolves
 * once they have.
 */
export async function startCore(
  adapter: BrowserAdapter,
  { boundTabs = NO_BOUND_TABS }: CoreOptions = {},
): Promise<Core> {
  const state: CoreState = { name: "Browse-like-with-Arc" };
  const spaces = new Spaces(adapter);
  const temporaryTabs = new TemporaryTabs(adapter, spaces, boundTabs);
  const adoption = new Adoption(adapter, spaces);
  const ready = spaces.start().then(() => Promise.all([temporaryTabs.start(), adoption.start()]));

  adapter.onMessage((message) => {
    if (isCoreRequest(message)) return Promise.resolve(state);
    if (isCreateSpaceRequest(message)) {
      return ready.then(() => spaces.create({ name: message.name, color: message.color }));
    }
    if (isTemporaryTabsRequest(message)) return ready.then(() => temporaryTabs.list());
    if (isOpenTemporaryTabRequest(message)) return ready.then(() => temporaryTabs.open(message.url));
    return undefined;
  });

  await ready;
  return { spaces, temporaryTabs, adoption };
}
