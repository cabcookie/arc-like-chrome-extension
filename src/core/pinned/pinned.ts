// Pinned entries and their bound tabs in the core (GENESIS.md, requirement 1).
// The active Space's folder is read as a tree; each entry has at most one
// bound tab. Every browser call goes through the adapter.

import type { BrowserAdapter } from "../adapter";
import type { Spaces } from "../spaces/spaces";
import type { PinnedFolder } from "./tree";

const notBuilt = () => Promise.reject(new Error("Not built yet"));

export class Pinned {
  constructor(
    private readonly adapter: BrowserAdapter,
    private readonly spaces: Spaces,
  ) {}

  /** Rebuilds the bindings from the open tabs. Call once, after the Spaces started. */
  async start(): Promise<void> {}

  /** The active Space's folder as a tree, or undefined while there is no active Space. */
  tree(): Promise<PinnedFolder | undefined> {
    return notBuilt();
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
