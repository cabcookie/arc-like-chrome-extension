// The messages the sidebar sends to the core, and the state it gets back.

import { SPACE_COLORS, type SpaceColor } from "./adapter";

export type CoreRequest = { type: "getState" };

/** Asks the core to create a Space; the answer is the new Space. */
export type CreateSpaceRequest = {
  type: "createSpace";
  name: string;
  color: SpaceColor;
};

/** Asks for the active Space's pinned tree; the answer is the tree, or null without a Space. */
export type PinnedTreeRequest = { type: "pinnedTree" };

/** Asks the core to open a pinned entry as its bound tab, or focus that tab. */
export type OpenEntryRequest = { type: "openEntry"; entryId: string };

/** Asks the core to take a drifted entry's bound tab back to the entry's URL. */
export type TakeBackEntryRequest = { type: "takeBackEntry"; entryId: string };

/** Asks the core to undo an unpin; the answer is the new entry's id, as `{ entryId }`. */
export type UndoUnpinRequest = { type: "undoUnpin"; entryId: string };

/** Reported to the sidebar when a tab is bound to a new entry: it moved to the pinned entries. */
export type PinnedReport = { type: "pinned"; entryId: string; tabId: number };

/**
 * Reported to the sidebar when an unpin can be undone: a bound entry's
 * bookmark was removed, its tab (`tabId`) moved to the temporary tabs, or one
 * action removed several pinned entries of a URL at once, open or closed
 * (ARC-74). An `undoUnpin` request with `entryId`, the first removed entry's
 * id, brings back every entry the unpin took until `undoUntil` (milliseconds
 * since the epoch).
 */
export type UnpinnedReport = {
  type: "unpinned";
  entryId: string;
  tabId?: number;
  title: string;
  undoUntil: number;
};

export interface CoreState {
  name: string;
}

export const ofType = (
  message: unknown,
  type: string,
): message is Record<string, unknown> =>
  typeof message === "object" &&
  message !== null &&
  (message as { type?: unknown }).type === type;

export function isCoreRequest(message: unknown): message is CoreRequest {
  return ofType(message, "getState");
}

export function isCreateSpaceRequest(
  message: unknown,
): message is CreateSpaceRequest {
  return (
    ofType(message, "createSpace") &&
    typeof message.name === "string" &&
    (SPACE_COLORS as readonly unknown[]).includes(message.color)
  );
}

export function isPinnedTreeRequest(
  message: unknown,
): message is PinnedTreeRequest {
  return ofType(message, "pinnedTree");
}

export function isOpenEntryRequest(
  message: unknown,
): message is OpenEntryRequest {
  return ofType(message, "openEntry") && typeof message.entryId === "string";
}

export function isTakeBackEntryRequest(
  message: unknown,
): message is TakeBackEntryRequest {
  return (
    ofType(message, "takeBackEntry") && typeof message.entryId === "string"
  );
}

export function isUndoUnpinRequest(
  message: unknown,
): message is UndoUnpinRequest {
  return ofType(message, "undoUnpin") && typeof message.entryId === "string";
}
