// Where the two windows of a split pair go (ARC-85, requirement 5): side by
// side on the screen the clicked window is on, each taking half of its
// available area (docs/spikes/split-pair.md). The available area leaves out
// the macOS menu bar and Dock and the Windows taskbar.

/** A rectangle on the desktop, in CSS pixels: a screen's available area or a window's bounds. */
export interface ScreenArea {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** Two windows shown side by side, by their ids. */
export interface Pair {
  left: number;
  right: number;
}

/** A window to place, and where. */
export interface Placement {
  windowId: number;
  bounds: ScreenArea;
}

/**
 * What a split click does: open a new window at `window` (a new pair), or
 * open a tab in the pair's other window `windowId`; and place the windows
 * that already exist.
 */
export type SplitPlan =
  | { open: "window"; window: ScreenArea; place: Placement[] }
  | { open: "tab"; windowId: number; place: Placement[] };

/** The left and right halves of an area; the right one takes an odd pixel. */
export function halves(area: ScreenArea): { left: ScreenArea; right: ScreenArea } {
  const half = Math.floor(area.width / 2);
  return {
    left: { left: area.left, top: area.top, width: half, height: area.height },
    right: { left: area.left + half, top: area.top, width: area.width - half, height: area.height },
  };
}

/**
 * Plans a split click in the window `windowId` on a screen with the available
 * area `area`. A window outside every pair goes to the left half and a new
 * window to the right; a window in a pair sends the link to the pair's other
 * window, and both go back to their halves.
 */
export function planSplit(pairs: readonly Pair[], windowId: number, area: ScreenArea): SplitPlan {
  const { left, right } = halves(area);
  const pair = pairs.find((p) => p.left === windowId || p.right === windowId);
  if (!pair) return { open: "window", window: right, place: [{ windowId, bounds: left }] };
  return {
    open: "tab",
    windowId: pair.left === windowId ? pair.right : pair.left,
    place: [
      { windowId: pair.left, bounds: left },
      { windowId: pair.right, bounds: right },
    ],
  };
}
