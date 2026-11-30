// The messages the sidebar sends to the core, and the state it gets back.

import { SPACE_COLORS, type SpaceColor } from "./adapter";

export type CoreRequest = { type: "getState" };

/** Asks the core to create a Space; the answer is the new Space. */
export type CreateSpaceRequest = { type: "createSpace"; name: string; color: SpaceColor };

/** Asks the core to make another Space the active one, as a Space icon or key does. */
export type SwitchSpaceRequest = { type: "switchSpace"; spaceId: string };

/** Asks for the active Space's pinned tree; the answer is the tree, or null without a Space. */
export type PinnedTreeRequest = { type: "pinnedTree" };

/** Asks the core to open a pinned entry as its bound tab, or focus that tab. */
export type OpenEntryRequest = { type: "openEntry"; entryId: string };

/** Asks the core to take a drifted entry's bound tab back to the entry's URL. */
export type TakeBackEntryRequest = { type: "takeBackEntry"; entryId: string };

export interface CoreState {
  name: string;
}

const ofType = (message: unknown, type: string): message is Record<string, unknown> =>
  typeof message === "object" &&
  message !== null &&
  (message as { type?: unknown }).type === type;

export function isCoreRequest(message: unknown): message is CoreRequest {
  return ofType(message, "getState");
}

export function isCreateSpaceRequest(message: unknown): message is CreateSpaceRequest {
  return (
    ofType(message, "createSpace") &&
    typeof message.name === "string" &&
    (SPACE_COLORS as readonly unknown[]).includes(message.color)
  );
}

export function isSwitchSpaceRequest(message: unknown): message is SwitchSpaceRequest {
  return ofType(message, "switchSpace") && typeof message.spaceId === "string";
}

export function isPinnedTreeRequest(message: unknown): message is PinnedTreeRequest {
  return ofType(message, "pinnedTree");
}

export function isOpenEntryRequest(message: unknown): message is OpenEntryRequest {
  return ofType(message, "openEntry") && typeof message.entryId === "string";
}

export function isTakeBackEntryRequest(message: unknown): message is TakeBackEntryRequest {
  return ofType(message, "takeBackEntry") && typeof message.entryId === "string";
}
