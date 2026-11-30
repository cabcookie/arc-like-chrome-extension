// Pinned entries and their bound tabs in the core (GENESIS.md, requirement 1).
// The active Space's folder is read as a tree; each entry has at most one
// bound tab. Every browser call goes through the adapter.

import type { BookmarkNode, BrowserAdapter } from "../adapter";
import type { Space } from "../spaces/stored";
import type { Spaces } from "../spaces/spaces";
import { readBindings, rebind, writeBindings, type Binding } from "./bindings";
import { findBelow, toPinnedTree, type PinnedEntry, type PinnedFolder } from "./tree";

const notBuilt = () => Promise.reject(new Error("Not built yet"));

export class Pinned {
  /** The binding of each open entry, by entry id. */
  private readonly bindings = new Map<string, Binding>();
  /** The last folder read, until a bookmark changes. */
  private cached: BookmarkNode | undefined;
  /** Counts bookmark changes, so a read that a change overtook is not cached. */
  private changes = 0;
  /** Every action and event runs after the one before, so none sees half of another. */
  private queue: Promise<unknown> = Promise.resolve();

  /**
   * Registers the core's listeners at once, so an event that wakes the
   * background script reaches them.
   */
  constructor(
    private readonly adapter: BrowserAdapter,
    private readonly spaces: Spaces,
  ) {
    adapter.bookmarks.onChanged((removedIds) => {
      this.changes++;
      this.cached = undefined;
      if (removedIds.some((id) => this.bindings.has(id))) {
        void this.serial(() => this.unbind((b) => removedIds.includes(b.entryId)));
      }
    });
    adapter.tabs.onRemoved((tabId) => void this.serial(() => this.unbind((b) => b.tabId === tabId)));
  }

  /** Rebuilds the bindings from the open tabs. Call once, after the Spaces started. */
  start(): Promise<void> {
    return this.serial(async () => {
      const { bookmarks, tabs } = this.adapter;
      const stored = await readBindings(this.adapter.storage);
      const kept: Binding[] = [];
      for (const binding of stored) {
        if ((await bookmarks.subTree(binding.entryId))?.kind === "bookmark") kept.push(binding);
      }
      for (const binding of rebind(kept, await tabs.all())) this.bindings.set(binding.entryId, binding);
      await this.save();
    });
  }

  /** The active Space's folder as a tree, or undefined while there is no active Space. */
  tree(): Promise<PinnedFolder | undefined> {
    return this.serial(async () => {
      const space = this.spaces.active();
      return space && this.read(space, { fresh: false });
    });
  }

  /** Opens the entry as its bound tab, or focuses the bound tab when it is open. */
  open(entryId: string): Promise<void> {
    return this.serial(async () => {
      const space = this.activeSpace();
      const entry = await this.entry(space, entryId);
      const { tabs } = this.adapter;
      const binding = this.bindings.get(entry.id);
      const bound = binding && (await tabs.get(binding.tabId));
      if (bound) return tabs.focus(bound);
      const tab = await tabs.open(entry.url, space.containerId);
      this.bindings.set(entry.id, {
        entryId: entry.id,
        tabId: tab.id,
        url: entry.url,
        containerId: space.containerId,
      });
      await this.save();
      await tabs.focus(tab);
    });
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

  /** Drops the bindings that match; their entries stay and show as closed. */
  private async unbind(matches: (binding: Binding) => boolean): Promise<void> {
    const dropped = [...this.bindings.values()].filter(matches);
    if (dropped.length === 0) return;
    for (const binding of dropped) this.bindings.delete(binding.entryId);
    await this.save();
  }

  private async save(): Promise<void> {
    await writeBindings(this.adapter.storage, [...this.bindings.values()]);
  }

  /** An entry of the active Space, read fresh so a moved bookmark is never mistaken. */
  private async entry(space: Space, entryId: string): Promise<PinnedEntry> {
    const tree = await this.read(space, { fresh: true });
    const entry = tree && findBelow(tree, entryId);
    if (entry?.kind !== "entry") throw new Error(`No pinned entry ${entryId} in the active Space`);
    return entry;
  }

  /** The Space's folder as a tree; `fresh` reads it from the browser even when cached. */
  private async read(space: Space, { fresh }: { fresh: boolean }): Promise<PinnedFolder | undefined> {
    let folder = this.cached?.id === space.folderId && !fresh ? this.cached : undefined;
    if (!folder) {
      const changes = this.changes;
      folder = await this.adapter.bookmarks.subTree(space.folderId);
      if (changes === this.changes) this.cached = folder;
    }
    return folder && toPinnedTree(folder, (id) => this.bindings.has(id));
  }

  private activeSpace(): Space {
    const space = this.spaces.active();
    if (!space) throw new Error("There is no active Space");
    return space;
  }

  private serial<T>(work: () => Promise<T>): Promise<T> {
    const result = this.queue.then(work);
    this.queue = result.catch(() => undefined);
    return result;
  }
}
