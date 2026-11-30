// Switching Spaces with the keyboard (requirement 9, ARC-36): one command per
// position, 1 to 9, each switching to the Space at that place in the sidebar.

import type { Spaces } from "./spaces";

/** How many Spaces have a key: positions 1 to 9. */
export const SPACE_KEY_COUNT = 9;

/** The command's name for a position, as the manifest declares it. */
export const spaceKeyCommand = (position: number): string => `switch-space-${position}`;

/** The position a command switches to, or undefined when it is no Space key. */
export function spaceKeyPosition(command: string): number | undefined {
  const match = /^switch-space-([1-9])$/.exec(command);
  return match ? Number(match[1]) : undefined;
}

/**
 * Switches to the Space at this position (1 is the first) in the sidebar's
 * order, through the same switch action as the Space icons. Without a Space
 * at that position, nothing happens.
 */
export async function switchToPosition(spaces: Spaces, position: number): Promise<void> {
  const space = spaces.list()[position - 1];
  if (space) await spaces.switchTo(space.id);
}
