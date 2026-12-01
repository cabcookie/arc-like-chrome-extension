// The message the click watch in a page sends for an Option+click (ARC-85).
// The background script adds the tab it came from.

import { ofType } from "../messages";
import { splitLinkUrl } from "./click-filter";
import type { ScreenArea } from "./tiling";

export const SPLIT_LINK = "splitLink";

/** An Option+click on a web link, with the available area of the page's screen. */
export type SplitLinkMessage = { type: typeof SPLIT_LINK; url: string; area: ScreenArea };

const isArea = (area: unknown): area is ScreenArea => {
  if (typeof area !== "object" || area === null) return false;
  const { left, top, width, height } = area as Record<string, unknown>;
  const finite = [left, top, width, height].every((n) => typeof n === "number" && Number.isFinite(n));
  return finite && (width as number) > 0 && (height as number) > 0;
};

export function isSplitLinkMessage(message: unknown): message is SplitLinkMessage {
  return (
    ofType(message, SPLIT_LINK) &&
    typeof message.url === "string" &&
    splitLinkUrl(message.url) !== undefined &&
    isArea(message.area)
  );
}
