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
import { FolderState } from "./sidebar/folders";
import { isSetFolderOpenRequest, isSidebarStateRequest, isSwitchSpaceRequest } from "./sidebar/messages";
import { sidebarState } from "./sidebar/state";
import { Adoption } from "./tabs/adoption";
import { isOpenTemporaryTabRequest, isTemporaryTabsRequest } from "./tabs/messages";
import { TemporaryTabs } from "./tabs/temporary";

export interface Core {
  spaces: Spaces;
  pinned: Pinned;
  temporaryTabs: TemporaryTabs;
  adoption: Adoption;
}

/**
 * Starts the core. The message handler and the tab and bookmark listeners are
 * registered at once, so no event that wakes the background script is lost;
 * a message waits until the parts it needs have started. The returned promise
 * resolves once they have.
 */
export async function startCore(adapter: BrowserAdapter): Promise<Core> {
  const state: CoreState = { name: "Browse-like-with-Arc" };
  const spaces = new Spaces(adapter);
  const pinned = new Pinned(adapter, spaces);
  const temporaryTabs = new TemporaryTabs(adapter, spaces, {
    has: (tabId) => pinned.isBoundTab(tabId),
  });
  const adoption = new Adoption(adapter, spaces);
  const folders = new FolderState(adapter.storage);
  const parts = { spaces, pinned, temporaryTabs, folders };
  const ready = spaces
    .start()
    .then(() => spaces.ensureOne())
    .then(() => Promise.all([pinned.start(), temporaryTabs.start(), adoption.start(), folders.start()]));

  adapter.onMessage((message) => {
    if (isCoreRequest(message)) return Promise.resolve(state);
    if (isCreateSpaceRequest(message)) {
      return ready.then(() => spaces.create({ name: message.name, color: message.color }));
    }
    if (isPinnedTreeRequest(message)) return ready.then(async () => (await pinned.tree()) ?? null);
    if (isOpenEntryRequest(message)) return ready.then(() => pinned.open(message.entryId));
    if (isTakeBackEntryRequest(message)) return ready.then(() => pinned.takeBack(message.entryId));
    if (isTemporaryTabsRequest(message)) return ready.then(() => temporaryTabs.list());
    if (isOpenTemporaryTabRequest(message)) return ready.then(() => temporaryTabs.open(message.url));
    if (isSidebarStateRequest(message)) return ready.then(() => sidebarState(parts));
    if (isSwitchSpaceRequest(message)) return ready.then(() => spaces.switchTo(message.spaceId));
    if (isSetFolderOpenRequest(message)) {
      return ready.then(() => folders.setOpen(message.folderId, message.open));
    }
    return undefined;
  });

  await ready;
  return { spaces, pinned, temporaryTabs, adoption };
}
