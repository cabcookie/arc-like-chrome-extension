// The requests the sidebar sends for pinned split pairs (ARC-93). The sidebar
// undoes an unpin with the undoUnpin request every unpin uses, with the
// pair's id as the entry's.

import { ofType } from "../messages";
import type { ScreenArea } from "./tiling";

/** Asks the core to pin the pair whose window shows the tab; the answer is `{ pairId }`, the folder's id. */
export type PinSplitPairRequest = { type: "pinSplitPair"; tabId: number };

/**
 * Asks the core to show a pinned pair's two pages side by side, on the
 * screen whose available area the sidebar's window is on.
 */
export type OpenSplitPairRequest = { type: "openSplitPair"; pairId: string; area: ScreenArea };

/** Asks the core to unpin a pinned pair: its folder and both bookmarks go; its tabs stay open. */
export type UnpinSplitPairRequest = { type: "unpinSplitPair"; pairId: string };

/** Asks the core to give a pinned pair a new name; the sidebar never sees the sign before it (ARC-96). */
export type RenameSplitPairRequest = { type: "renameSplitPair"; pairId: string; name: string };

export type PinnedPairRequest = PinSplitPairRequest | OpenSplitPairRequest | UnpinSplitPairRequest | RenameSplitPairRequest;

const isArea = (area: unknown): area is ScreenArea => {
  if (typeof area !== "object" || area === null) return false;
  const { left, top, width, height } = area as Record<string, unknown>;
  const finite = [left, top, width, height].every((n) => typeof n === "number" && Number.isFinite(n));
  return finite && (width as number) > 0 && (height as number) > 0;
};

export function isPinSplitPairRequest(message: unknown): message is PinSplitPairRequest {
  return ofType(message, "pinSplitPair") && typeof message.tabId === "number";
}

export function isOpenSplitPairRequest(message: unknown): message is OpenSplitPairRequest {
  return ofType(message, "openSplitPair") && typeof message.pairId === "string" && isArea(message.area);
}

export function isUnpinSplitPairRequest(message: unknown): message is UnpinSplitPairRequest {
  return ofType(message, "unpinSplitPair") && typeof message.pairId === "string";
}

export function isRenameSplitPairRequest(message: unknown): message is RenameSplitPairRequest {
  return ofType(message, "renameSplitPair") && typeof message.pairId === "string" && typeof message.name === "string";
}
