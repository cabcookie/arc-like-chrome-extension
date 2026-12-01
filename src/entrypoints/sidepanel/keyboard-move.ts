// Moving a pinned row by keyboard (ARC-61, choice 19 of the mock-up): the
// move each ⌥ arrow key sends for the focused row. It is the same move a drop
// sends (drop.ts), so the core and Firefox take it alike.

import type { PinnedFolder } from "../../core/pinned/tree";
import { dropMove, locate, takesNodes, type DropMove } from "./drop";

/** ⌥↑, ⌥↓, ⌥→ and ⌥←: up, down, into the folder before, out of the folder. */
export type MoveKey = "up" | "down" | "into" | "out";

export interface KeyboardMove {
  move: DropMove;
  /** What a screen reader reads once the row has moved; never shown. */
  words: string;
  /** The collapsed folder the row moves into, which opens with the move. */
  open?: string;
}

/**
 * The move a key sends for the row `id`, or undefined when it has nowhere to
 * go: the top or the bottom of its folder, no folder right before it, or
 * already at the Space's top level.
 */
export function keyboardMove(tree: PinnedFolder, collapsed: ReadonlySet<string>, id: string, key: MoveKey): KeyboardMove | undefined {
  const at = locate(tree, id);
  if (!at) return undefined;
  const { parent, index } = at;
  const before = parent.children[index - 1];
  const after = parent.children[index + 1];

  const result = (move: DropMove | undefined, words: string, open?: string): KeyboardMove | undefined =>
    move && { move, words, ...(open !== undefined && { open }) };

  switch (key) {
    case "up":
      return before && result(dropMove(tree, id, before.id, "before"), "Moved up");
    case "down":
      return after && result(dropMove(tree, id, after.id, "after"), "Moved down");
    case "into":
      if (!takesNodes(before)) return undefined;
      return result(dropMove(tree, id, before.id, "into"), `Moved into “${before.title}”`, collapsed.has(before.id) ? before.id : undefined);
    case "out":
      if (parent.id === tree.id) return undefined;
      return result(dropMove(tree, id, parent.id, "after"), `Moved out of “${parent.title}”`);
  }
}

/**
 * The rows on screen, top to bottom: every row, except those inside a
 * collapsed folder and the pages of a pinned split pair, which is one row.
 */
export function visibleRows(folder: PinnedFolder, collapsed: ReadonlySet<string>): string[] {
  return folder.children.flatMap((child) =>
    takesNodes(child) && !collapsed.has(child.id) ? [child.id, ...visibleRows(child, collapsed)] : [child.id],
  );
}
