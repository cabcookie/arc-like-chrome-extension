// What an unpin needs to be undone (requirement 3, ARC-37): each removed
// bookmark's title, URL, folder and position, and the tab it was bound to.
// Each undo lasts 5 seconds, as long as the sidebar's undo bar (ARC-24).
//
// One user action can remove several pinned entries: Firefox's Edit bookmark
// panel removes a page's bookmark in every folder, and so in every Space, one
// after the other (ARC-74, choice 27). Removals of the same URL within a short
// burst are one unpin, undone together.

import type { BookmarkNode } from "../adapter";

/** How long an unpin can be undone, in milliseconds. */
export const UNDO_MS = 5_000;

/** The longest gap between two removals of the same URL that are one unpin, in milliseconds. */
export const BURST_MS = 1_000;

/** A pinned entry an unpin removed. */
export interface RemovedEntry {
  /** The removed bookmark's id. */
  entryId: string;
  title: string;
  url: string;
  /** The folder it was in, and its position there. */
  parentId: string;
  index: number;
  /** The tab it was bound to, and that tab's container; none for a closed entry. */
  bound?: { tabId: number; containerId: string };
}

export interface Unpin {
  /** The first removed entry's id, which names the unpin. */
  entryId: string;
  /** The removed entries, in the order they were removed. */
  entries: RemovedEntry[];
  /** When the last entry was removed, in milliseconds since the epoch. */
  last: number;
  /** When the undo ends, in milliseconds since the epoch; set once the unpin is offered. */
  until?: number;
}

/**
 * Whether the unpin is offered for undo: it took a bound entry, as a single
 * unpin always did, or several entries at once.
 */
export const undoable = (unpin: Unpin): boolean =>
  unpin.entries.length > 1 ||
  unpin.entries.some((entry) => entry.bound !== undefined);

/** The unpins that can still be undone, by their first entry's id. */
export class Undos {
  private readonly unpins = new Map<string, Unpin>();

  /** Adds a removed entry to the running burst of its URL, or starts an unpin of its own; returns that unpin. */
  add(entry: RemovedEntry, now: number): Unpin {
    this.drop(now);
    const running = [...this.unpins.values()].find(
      (u) => u.entries[0]!.url === entry.url && now - u.last <= BURST_MS,
    );
    if (running) {
      running.entries.push(entry);
      running.last = now;
      return running;
    }
    const unpin: Unpin = {
      entryId: entry.entryId,
      entries: [entry],
      last: now,
    };
    this.unpins.set(entry.entryId, unpin);
    return unpin;
  }

  /** Takes an offered unpin out, once; undefined when there is none or its time is up. */
  take(entryId: string, now: number): Unpin | undefined {
    this.drop(now);
    const unpin = this.unpins.get(entryId);
    if (unpin?.until === undefined) return undefined;
    this.unpins.delete(entryId);
    return unpin;
  }

  /** Drops an offered unpin whose time is up, and a burst that ended without being offered. */
  private drop(now: number): void {
    for (const [id, unpin] of this.unpins) {
      const ended =
        unpin.until === undefined
          ? now - unpin.last > BURST_MS
          : unpin.until < now;
      if (ended) this.unpins.delete(id);
    }
  }
}

/** Whether the folder is one of the Spaces' folders or inside one, below the root folder "Spaces". */
export function inSpaces(
  root: BookmarkNode | undefined,
  spaceFolderIds: string[],
  folderId: string,
): boolean {
  const within = (node: BookmarkNode, inSpace: boolean): boolean => {
    const here = inSpace || spaceFolderIds.includes(node.id);
    if (node.id === folderId) return here;
    return (node.children ?? []).some((child) => within(child, here));
  };
  return root !== undefined && within(root, false);
}
