// The command bar's one way to the core (ARC-91): the browser adapter
// implements it, so the bar, wherever it is mounted (the toolbar button's
// popup, the overlay over a web page, and the new tab page), never calls
// browser APIs itself.

import type { CommandBarState } from "../core/command-bar/messages";
import type { SearchTarget } from "../core/visits/messages";
import type { SearchResult } from "../core/visits/search";

export interface CommandBarChannel {
  /** Whether the bar is on, the active Space's name and the default engine's name. */
  barState(): Promise<CommandBarState>;
  /** The active Space's best matches for the query, at most `limit`. */
  search(query: string, limit: number): Promise<SearchResult[]>;
  /** Opens a result or the typed text, as the core decides (choice 33). */
  open(target: SearchTarget): Promise<void>;
}

/**
 * The new tab page's channel (ARC-95, choice 29): its results open in its own
 * tab or close it, and Esc asks to close it.
 */
export interface NewTabChannel extends CommandBarChannel {
  /** Closes the page's tab; false when it stays, as the only tab its window shows. */
  closeTab(): Promise<boolean>;
}
