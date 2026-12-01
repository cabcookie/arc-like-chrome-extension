// How a pinned split pair is stored (ARC-93, choice 47): a folder in the
// Space's folder whose name starts with "◫ " (U+25EB and a space) and that
// holds exactly two bookmarks, the left page's, then the right page's. A
// folder is a pair only while it has that shape; any other folder is an
// ordinary folder with pinned tabs, so no edit in Firefox's bookmarks loses a
// page. storage.local keeps nothing of a pair.

import type { BookmarkNode } from "../adapter";

/** The sign a pair's folder name starts with, the space after it included. */
export const PAIR_SIGN = "◫ ";

/** A pinned split pair as its folder holds it. */
export interface PinnedPair {
  /** The folder's id, which names the pair. */
  id: string;
  /** The folder's name after the sign. */
  name: string;
  left: BookmarkNode;
  right: BookmarkNode;
}

/** The folder name of a pair with this name. */
export const pairFolderTitle = (name: string): string => `${PAIR_SIGN}${name}`;

/**
 * The name of a folder that has the sign but no pair's shape, as the sidebar
 * shows it while split pairs are on: without the sign, which the sidebar never
 * shows (choice 45), such as a pair one of whose pages was removed (choice 46).
 */
export const shownFolderTitle = (title: string): string =>
  title.startsWith(PAIR_SIGN) ? title.slice(PAIR_SIGN.length) : title;

const isPage = (node: BookmarkNode | undefined): node is BookmarkNode =>
  node?.kind === "bookmark" && node.url !== undefined;

/** The pair the node holds, or undefined when it is no folder of a pair's shape. */
export function pairOf(node: BookmarkNode): PinnedPair | undefined {
  if (node.kind !== "folder" || !node.title.startsWith(PAIR_SIGN)) return undefined;
  const children = node.children ?? [];
  const [left, right] = children;
  if (children.length !== 2 || !isPage(left) || !isPage(right)) return undefined;
  return { id: node.id, name: node.title.slice(PAIR_SIGN.length), left, right };
}
