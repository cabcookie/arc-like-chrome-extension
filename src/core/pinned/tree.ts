// The active Space's folder as the sidebar shows it: folders and pinned
// entries, in the folder's order (GENESIS.md, requirement 1).

import type { BookmarkNode } from "../adapter";
import { pairOf } from "../split-pair/pinned-pair";
import type { Binding } from "./bindings";
import { drifted } from "./drift";

/** A bookmark in the Space's folder. */
export interface PinnedEntry {
  kind: "entry";
  id: string;
  title: string;
  url: string;
  /** Whether the entry has a bound tab; a closed entry has none. */
  open: boolean;
  /** The bound tab's id; set only while the entry is open. */
  tabId?: number;
  /** The bound tab's favicon, when it has one; the sidebar's state sets it. */
  favIconUrl?: string;
  /** Whether the bound tab shows another page than the entry's (requirement 4). */
  drifted: boolean;
  /** The page the drifted bound tab shows; set only while the entry is drifted. */
  current?: { title: string; url: string };
}

export interface PinnedFolder {
  kind: "folder";
  id: string;
  title: string;
  children: PinnedNode[];
  /**
   * Set when the folder has a pinned split pair's shape (ARC-93, choice 47):
   * the pair's name, after the sign. The sidebar's state keeps it only while
   * the flag "split-pairs" is on.
   */
  pair?: { name: string };
}

export type PinnedNode = PinnedEntry | PinnedFolder;

/**
 * Turns the Space's folder, as the adapter reads it, into the pinned tree.
 * Separators are left out; `bindingOf` gives the binding of each entry that
 * has a bound tab.
 */
export function toPinnedTree(
  folder: BookmarkNode,
  bindingOf: (entryId: string) => Binding | undefined,
): PinnedFolder {
  const children: PinnedNode[] = [];
  for (const child of folder.children ?? []) {
    if (child.kind === "folder") children.push(toPinnedTree(child, bindingOf));
    else if (child.kind === "bookmark" && child.url !== undefined) {
      children.push(toEntry(child.id, child.title, child.url, bindingOf(child.id)));
    }
  }
  const tree: PinnedFolder = { kind: "folder", id: folder.id, title: folder.title, children };
  const pair = pairOf(folder);
  if (pair) tree.pair = { name: pair.name };
  return tree;
}

function toEntry(id: string, title: string, url: string, binding: Binding | undefined): PinnedEntry {
  if (!binding) return { kind: "entry", id, title, url, open: false, drifted: false };
  const { tabId } = binding;
  if (!drifted(url, binding.url)) return { kind: "entry", id, title, url, open: true, tabId, drifted: false };
  const current = { title: binding.title ?? binding.url, url: binding.url };
  return { kind: "entry", id, title, url, open: true, tabId, drifted: true, current };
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
