// Pinned entries and their bound tabs in the core (GENESIS.md, requirement 1).
// The active Space's folder is read as a tree; each entry has at most one
// bound tab. Every browser call goes through the adapter.

import type { BrowserAdapter } from "../adapter";
import type { Spaces } from "../spaces/spaces";
import { toPinnedTree, type PinnedFolder } from "./tree";

const notBuilt = () => Promise.reject(new Error("Not built yet"));

export class Pinned {
  /** The last tree read, until a bookmark changes. */
  private cached: PinnedFolder | undefined;

  /**
   * Registers the core's bookmark listener at once, so an event that wakes
   * the background script reaches it.
   */
  constructor(
    private readonly adapter: BrowserAdapter,
    private readonly spaces: Spaces,
  ) {
    adapter.bookmarks.onChanged(() => (this.cached = undefined));
  }

  /** Rebuilds the bindings from the open tabs. Call once, after the Spaces started. */
  async start(): Promise<void> {}

  /** The active Space's folder as a tree, or undefined while there is no active Space. */
  async tree(): Promise<PinnedFolder | undefined> {
    const space = this.spaces.active();
    if (!space) return undefined;
    if (this.cached?.id === space.folderId) return this.cached;
    const folder = await this.adapter.bookmarks.subTree(space.folderId);
    this.cached = folder && toPinnedTree(folder, () => false);
    return this.cached;
  }

  /** Opens the entry as its bound tab, or focuses the bound tab when it is open. */
  open(entryId: string): Promise<void> {
    void entryId;
    return notBuilt();
  }

  /** Moves an entry or folder to a folder of the active Space, at an index in it. */
  move(id: string, destination: { parentId: string; index?: number }): Promise<void> {
    void id, destination;
    return notBuilt();
  }

  /** Creates a folder inside the active Space's folder and returns its id. */
  createFolder(parentId: string, title: string): Promise<string> {
    void parentId, title;
    return notBuilt();
  }

  renameFolder(id: string, title: string): Promise<void> {
    void id, title;
    return notBuilt();
  }

  /** Deletes a folder; one that holds entries only with `confirmed` true. */
  deleteFolder(id: string, options: { confirmed?: boolean } = {}): Promise<void> {
    void id, options;
    return notBuilt();
  }
}
