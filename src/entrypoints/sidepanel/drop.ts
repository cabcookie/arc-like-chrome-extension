// Where a pinned entry or folder dragged in the sidebar lands (ARC-45). The
// sidebar works out the move from the tree the core sent, and sends it to the
// core, which moves the bookmark; the sidebar keeps no tree of its own.

import { findBelow, type PinnedFolder, type PinnedNode } from "../../core/pinned/tree";

/** Where on the row under the pointer the dragged node goes. */
export type DropPlace = "before" | "after" | "into";

/** A move as the core takes it: the node's folder and its index there once it has moved. */
export interface DropMove {
  id: string;
  parentId: string;
  index: number;
}

/** The row under the pointer: an entry, or a folder that shows its children or not. */
export interface DropRow {
  kind: "entry" | "folder";
  expanded: boolean;
}

/**
 * The place on a row `height` pixels high, `y` pixels below its top edge. An
 * entry takes the node before or after it. A folder takes it into itself,
 * except at its top edge, and at its bottom edge while it is collapsed.
 */
export function dropPlace(row: DropRow, y: number, height: number): DropPlace {
  if (row.kind === "entry") return y < height / 2 ? "before" : "after";
  if (y < height / 4) return "before";
  if (!row.expanded && y > (height * 3) / 4) return "after";
  return "into";
}

/** The folder that holds the node, and the node's index in it. */
export function locate(folder: PinnedFolder, id: string): { parent: PinnedFolder; index: number } | undefined {
  const index = folder.children.findIndex((child) => child.id === id);
  if (index >= 0) return { parent: folder, index };
  for (const child of folder.children) {
    const found = child.kind === "folder" ? locate(child, id) : undefined;
    if (found) return found;
  }
  return undefined;
}

/**
 * Whether the node takes nodes into it: a folder, but not a pinned split
 * pair's, which holds its two pages and nothing else (ARC-96, choice 40).
 */
export const takesNodes = (node: PinnedNode | undefined): node is PinnedFolder => node?.kind === "folder" && !node.pair;

/** Whether `target` is `node` itself or below it. */
const within = (node: PinnedNode, target: string): boolean =>
  node.id === target || (node.kind === "folder" && findBelow(node, target) !== undefined);

/** The folder a node dropped at `place` on the node `targetId` goes into, and the gap there it takes. */
function dropGap(tree: PinnedFolder, targetId: string, place: DropPlace): { parent: PinnedFolder; gap: number } | undefined {
  if (place === "into") {
    const target = targetId === tree.id ? tree : findBelow(tree, targetId);
    return takesNodes(target) ? { parent: target, gap: target.children.length } : undefined;
  }
  const at = locate(tree, targetId);
  return at && { parent: at.parent, gap: at.index + (place === "after" ? 1 : 0) };
}

/**
 * The move that drops the node `id` at `place` on the node `targetId`, or
 * undefined when the drop does nothing: the node is not in the tree, would
 * land inside itself, or would stay where it is. Dropping into the tree's
 * own folder puts the node at its end.
 */
export function dropMove(tree: PinnedFolder, id: string, targetId: string, place: DropPlace): DropMove | undefined {
  const from = locate(tree, id);
  if (!from) return undefined;
  const node = from.parent.children[from.index]!;
  if (within(node, targetId)) return undefined;
  const to = dropGap(tree, targetId, place);
  if (!to) return undefined;

  // The index once the node has left its place: one less behind it in its own folder.
  const sameFolder = to.parent.id === from.parent.id;
  const index = sameFolder && from.index < to.gap ? to.gap - 1 : to.gap;
  if (sameFolder && index === from.index) return undefined;
  return { id, parentId: to.parent.id, index };
}

/**
 * Where a temporary tab dropped at `place` on the node `targetId` is pinned
 * (ARC-73): the folder and the index its new bookmark takes there, or
 * undefined when the target is not in the tree.
 */
export function dropPin(tree: PinnedFolder, targetId: string, place: DropPlace): { parentId: string; index: number } | undefined {
  const to = dropGap(tree, targetId, place);
  return to && { parentId: to.parent.id, index: to.gap };
}

/** Where on a Space's dot under the pointer the dragged Space goes (ARC-58): its left or right half. */
export function dotPlace(x: number, width: number): "before" | "after" {
  return x < width / 2 ? "before" : "after";
}

/**
 * The index a Space dragged among the Spaces `ids` has once it has moved to
 * `place` on the Space `targetId`, or undefined when it would stay where it is.
 */
export function spaceDropIndex(ids: string[], id: string, targetId: string, place: "before" | "after"): number | undefined {
  const from = ids.indexOf(id);
  const at = ids.indexOf(targetId);
  if (from < 0 || at < 0) return undefined;
  const gap = at + (place === "after" ? 1 : 0);
  const index = from < gap ? gap - 1 : gap;
  return index === from ? undefined : index;
}
