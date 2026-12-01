// The screen a pinned split pair is tiled on (ARC-96, choice 44): the
// available area of the screen the sidebar's window is on, as the click watch
// reads it in a page (ARC-85). It needs no permission.

import type { ScreenArea } from "../../core/split-pair/tiling";

export function screenArea(): ScreenArea {
  const screen = window.screen as Screen & { availLeft?: number; availTop?: number };
  return {
    left: screen.availLeft ?? 0,
    top: screen.availTop ?? 0,
    width: screen.availWidth || window.outerWidth,
    height: screen.availHeight || window.outerHeight,
  };
}
