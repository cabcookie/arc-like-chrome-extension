// What an unpin needs to be undone (requirement 3, ARC-37): the removed
// bookmark's title, URL, folder and position, and the tab it was bound to.
// Each undo lasts 5 seconds, as long as the sidebar's undo bar (ARC-24).

/** How long an unpin can be undone, in milliseconds. */
export const UNDO_MS = 5_000;

export interface Unpinned {
  /** The removed bookmark's id. */
  entryId: string;
  title: string;
  url: string;
  /** The folder it was in, and its position there. */
  parentId: string;
  index: number;
  /** The tab it was bound to, and that tab's container. */
  tabId: number;
  containerId: string;
  /** When the undo ends, in milliseconds since the epoch. */
  until: number;
}

/** The unpins that can still be undone, by the removed bookmark's id. */
export class Undos {
  private readonly unpinned = new Map<string, Unpinned>();

  add(unpinned: Unpinned, now: number): void {
    this.drop(now);
    this.unpinned.set(unpinned.entryId, unpinned);
  }

  /** Takes the unpin out, once; undefined when there is none or its time is up. */
  take(entryId: string, now: number): Unpinned | undefined {
    this.drop(now);
    const unpinned = this.unpinned.get(entryId);
    this.unpinned.delete(entryId);
    return unpinned;
  }

  private drop(now: number): void {
    for (const [id, unpinned] of this.unpinned) if (unpinned.until < now) this.unpinned.delete(id);
  }
}
