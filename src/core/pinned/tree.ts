// The active Space's folder as the sidebar shows it: folders and pinned
// entries, in the folder's order (GENESIS.md, requirement 1).

import type { BookmarkNode } from "../adapter";

/** A bookmark in the Space's folder. */
export interface PinnedEntry {
  kind: "entry";
  id: string;
  title: string;
  url: string;
  /** Whether the entry has a bound tab; a closed entry has none. */
  open: boolean;
}

export interface PinnedFolder {
  kind: "folder";
  id: string;
  title: string;
  children: PinnedNode[];
}

export type PinnedNode = PinnedEntry | PinnedFolder;

/**
 * Turns the Space's folder, as the adapter reads it, into the pinned tree.
 * Separators are left out; `isOpen` tells which entries have a bound tab.
 */
export function toPinnedTree(
  folder: BookmarkNode,
  isOpen: (entryId: string) => boolean,
): PinnedFolder {
  const children: PinnedNode[] = [];
  for (const child of folder.children ?? []) {
    if (child.kind === "folder") children.push(toPinnedTree(child, isOpen));
    else if (child.kind === "bookmark" && child.url !== undefined) {
      const { id, title, url } = child;
      children.push({ kind: "entry", id, title, url, open: isOpen(id) });
    }
  }
  return { kind: "folder", id: folder.id, title: folder.title, children };
}

/** The node with this id below the folder, at any depth; never the folder itself. */
export function findBelow(folder: PinnedFolder, id: string): PinnedNode | undefined {
  for (const child of folder.children) {
    if (child.id === id) return child;
    const found = child.kind === "folder" ? findBelow(child, id) : undefined;
    if (found) return found;
  }
  return undefined;
}
