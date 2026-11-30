// Which new bookmarks are pins (requirement 3, ARC-13). Firefox's Cmd+D, its
// star button and its Bookmarks menu all save a bookmark of the active tab,
// and the extension cannot tell them apart; each of them pins. Every other
// new bookmark stays where it is.

import type { ActiveTab, CreatedBookmark } from "../adapter";
import type { Space } from "../spaces/stored";

/**
 * How old a new bookmark may be and still be a pin, in milliseconds. A
 * bookmark the user just saved was added a moment ago; one from Sync or an
 * import keeps the time it was first added elsewhere.
 */
export const PIN_FRESH_MS = 10_000;

/**
 * The Space a new bookmark pins the tab to, or undefined when it is no pin: it
 * must be just added, and of the URL of the active tab of the focused browser
 * window, which is in a Space's container and not in a private window.
 */
export function pinSpace(
  bookmark: CreatedBookmark,
  tab: ActiveTab | undefined,
  spaces: readonly Space[],
  now: number,
): Space | undefined {
  if (now - bookmark.dateAdded > PIN_FRESH_MS) return undefined;
  if (!tab || tab.private || tab.url !== bookmark.url) return undefined;
  return spaces.find((space) => space.containerId === tab.containerId);
}
