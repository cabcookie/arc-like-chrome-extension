// The colours a user picks for a Space (ARC-49, choice 11 of the mock-up
// approved in ARC-35): eight of Firefox's nine container colours, in Firefox's
// order. The ninth, "toolbar", follows the theme and shows as grey, so it
// would not tell Spaces apart.

import type { SpaceColor } from "../adapter";

export const PICKABLE_COLORS = ["blue", "turquoise", "green", "yellow", "orange", "red", "pink", "purple"] as const;

export type PickableColor = (typeof PICKABLE_COLORS)[number];

export function isPickableColor(color: unknown): color is PickableColor {
  return (PICKABLE_COLORS as readonly unknown[]).includes(color);
}

/** The first colour no Space uses, or the first colour when every one is taken. */
export function firstFreeColor(used: Iterable<SpaceColor>): PickableColor {
  const taken = new Set<SpaceColor>(used);
  return PICKABLE_COLORS.find((color) => !taken.has(color)) ?? PICKABLE_COLORS[0];
}
