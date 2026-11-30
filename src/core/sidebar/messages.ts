// The messages the sidebar panel sends to show the core's state and act on it
// (ARC-33). The sidebar keeps no state of its own: it shows what the core
// sends and sends these back.

import { ofType } from "../messages";

/** Asks for everything the sidebar shows; the answer is a SidebarState. */
export type SidebarStateRequest = { type: "sidebarState" };

/** Asks the core to make another Space the active one. */
export type SwitchSpaceRequest = { type: "switchSpace"; spaceId: string };

/** Asks the core to remember a folder as expanded (open) or collapsed. */
export type SetFolderOpenRequest = { type: "setFolderOpen"; folderId: string; open: boolean };

/** Asks the core to close an open entry's bound tab; the entry stays. */
export type CloseEntryTabRequest = { type: "closeEntryTab"; entryId: string };

/** Asks the core to close a temporary tab of the active Space. */
export type CloseTemporaryTabRequest = { type: "closeTemporaryTab"; tabId: number };

/** Asks the core to show a temporary tab of the active Space. */
export type FocusTemporaryTabRequest = { type: "focusTemporaryTab"; tabId: number };

/** Asks the core to reload a tab: the one the sidebar's window shows. */
export type ReloadTabRequest = { type: "reloadTab"; tabId: number };

/**
 * Asks the core to take a tab to the address typed into the header, or to
 * search for the text with the default engine when it names no address
 * (ARC-50); the answer is whether the tab went anywhere: false for blank text.
 */
export type NavigateTabRequest = { type: "navigateTab"; tabId: number; text: string };

/**
 * Asks the core to move a pinned entry or folder, dragged in the sidebar, to
 * a folder of the active Space: `index` is its place there once it has moved.
 */
export type MovePinnedRequest = { type: "movePinned"; id: string; parentId: string; index: number };

/** Asks the core to create a folder in the active Space's folder or a folder inside it. */
export type CreateFolderRequest = { type: "createFolder"; parentId: string; title: string };

/** Asks the core to rename a folder inside the active Space's folder. */
export type RenameFolderRequest = { type: "renameFolder"; id: string; title: string };

/**
 * Asks the core to rename a pinned entry of the active Space, and to give it
 * the address the user typed when `url` is set (ARC-72).
 */
export type EditEntryRequest = { type: "editEntry"; id: string; title: string; url?: string };

/**
 * Asks the core to pin a temporary tab of the active Space (ARC-73): dragged
 * up, at `index` in the folder `parentId`; with Pin tab, without a place, at
 * the end of the Space. The answer is `{ entryId }`.
 */
export type PinTabRequest = { type: "pinTab"; tabId: number; parentId?: string; index?: number };

/**
 * Asks the core to delete a folder inside the active Space's folder; one that
 * holds pinned entries only with `confirmed` true, after the user said yes.
 */
export type DeleteFolderRequest = { type: "deleteFolder"; id: string; confirmed?: boolean };

export function isSidebarStateRequest(message: unknown): message is SidebarStateRequest {
  return ofType(message, "sidebarState");
}

export function isSwitchSpaceRequest(message: unknown): message is SwitchSpaceRequest {
  return ofType(message, "switchSpace") && typeof message.spaceId === "string";
}

export function isSetFolderOpenRequest(message: unknown): message is SetFolderOpenRequest {
  return (
    ofType(message, "setFolderOpen") &&
    typeof message.folderId === "string" &&
    typeof message.open === "boolean"
  );
}

const withEntryId = (message: unknown, type: string): message is { entryId: string } =>
  ofType(message, type) && typeof message.entryId === "string";

const withTabId = (message: unknown, type: string): message is { tabId: number } =>
  ofType(message, type) && typeof message.tabId === "number";

export function isCloseEntryTabRequest(message: unknown): message is CloseEntryTabRequest {
  return withEntryId(message, "closeEntryTab");
}

export function isCloseTemporaryTabRequest(message: unknown): message is CloseTemporaryTabRequest {
  return withTabId(message, "closeTemporaryTab");
}

export function isFocusTemporaryTabRequest(message: unknown): message is FocusTemporaryTabRequest {
  return withTabId(message, "focusTemporaryTab");
}

export function isReloadTabRequest(message: unknown): message is ReloadTabRequest {
  return withTabId(message, "reloadTab");
}

export function isNavigateTabRequest(message: unknown): message is NavigateTabRequest {
  return withTabId(message, "navigateTab") && typeof (message as { text?: unknown }).text === "string";
}

export function isMovePinnedRequest(message: unknown): message is MovePinnedRequest {
  return (
    ofType(message, "movePinned") &&
    typeof message.id === "string" &&
    typeof message.parentId === "string" &&
    Number.isInteger(message.index) &&
    (message.index as number) >= 0
  );
}

/** A folder's name: text that is more than spaces. */
const isName = (title: unknown): title is string => typeof title === "string" && title.trim() !== "";

export function isCreateFolderRequest(message: unknown): message is CreateFolderRequest {
  return ofType(message, "createFolder") && typeof message.parentId === "string" && isName(message.title);
}

export function isRenameFolderRequest(message: unknown): message is RenameFolderRequest {
  return ofType(message, "renameFolder") && typeof message.id === "string" && isName(message.title);
}

export function isEditEntryRequest(message: unknown): message is EditEntryRequest {
  return (
    ofType(message, "editEntry") &&
    typeof message.id === "string" &&
    typeof message.title === "string" &&
    (message.url === undefined || typeof message.url === "string")
  );
}

/** A place is a folder and an index in it, or none at all. */
const isPlace = (parentId: unknown, index: unknown): boolean =>
  (parentId === undefined && index === undefined) ||
  (typeof parentId === "string" && Number.isInteger(index) && (index as number) >= 0);

export function isPinTabRequest(message: unknown): message is PinTabRequest {
  return withTabId(message, "pinTab") && isPlace((message as PinTabRequest).parentId, (message as PinTabRequest).index);
}

export function isDeleteFolderRequest(message: unknown): message is DeleteFolderRequest {
  return (
    ofType(message, "deleteFolder") &&
    typeof message.id === "string" &&
    (message.confirmed === undefined || typeof message.confirmed === "boolean")
  );
}
