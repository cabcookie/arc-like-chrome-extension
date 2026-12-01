// Spaces in the core: each Space owns one container and one bookmark folder
// under the root folder "Spaces" in Other Bookmarks (GENESIS.md, requirement 9).
// Every browser call goes through the adapter.

import type { BookmarkNode, BrowserAdapter, SpaceColor } from "../adapter";
import { firstFreeColor } from "./colors";
import { readLayout, writeLayout, type Space, type StoredSpaces } from "./stored";

export const ROOT_FOLDER_TITLE = "Spaces";

/** The icon of every Space's container, which Firefox shows on its tabs. */
export const SPACE_CONTAINER_ICON = "circle";

/** Hears of a change of the active Space and of a Space that is about to go. */
export interface SpaceObserver {
  /** The active Space changed to this one: by a switch, or because the active Space was deleted. */
  activated(space: Space): Promise<void>;
  /** The Space is about to be deleted; its container still exists. */
  deleting(space: Space): Promise<void>;
}

/** The Space the core creates when there is none and "Spaces" holds no folder, as the owner chose in ARC-24. */
export const FIRST_SPACE = { name: "Personal", color: "blue" } as const;

export class Spaces {
  private layout: StoredSpaces | undefined;
  private readonly observers: SpaceObserver[] = [];
  private recovering: Promise<boolean> | undefined;
  /** How many switches and deletions are running; each selects tabs of its own. */
  private changes = 0;

  constructor(private readonly adapter: BrowserAdapter) {}

  /**
   * Loads the Spaces, finds or creates the root folder, and repairs every
   * Space whose container or folder the user removed outside the extension.
   * Repairs only create; they never delete a bookmark. Call once, first.
   */
  async start(): Promise<void> {
    const layout = await readLayout(this.adapter.storage);
    layout.rootFolderId = await this.findOrCreateRoot(layout.rootFolderId);
    this.layout = layout;
    for (const space of layout.spaces) await this.repair(space);
    await this.save();
  }

  /**
   * When no Space is stored, as after an install, makes a Space of each folder
   * directly in "Spaces", in their order, with the folder's name, the first
   * colour no other Space uses and a new container; it changes no bookmark
   * (choice 56, ARC-112). When "Spaces" holds no folder, it creates "Personal",
   * so the sidebar always has a Space to show.
   */
  async ensureOne(): Promise<void> {
    if (this.state().spaces.length > 0) return;
    const root = await this.adapter.bookmarks.subTree(this.rootId());
    const folders = (root?.children ?? []).filter((node) => node.kind === "folder");
    for (const folder of folders) await this.adoptFolder(folder);
    if (folders.length === 0) await this.create({ ...FIRST_SPACE });
  }

  /** Registers an observer, which every switch and deletion awaits. */
  observe(observer: SpaceObserver): void {
    this.observers.push(observer);
  }

  /** The Spaces in their order. */
  list(): Space[] {
    return [...this.state().spaces]
      .sort((a, b) => a.order - b.order)
      .map((s) => ({ ...s }));
  }

  /** The id of the root folder "Spaces", which holds every Space's folder. */
  rootFolderId(): string {
    return this.rootId();
  }

  /** The Space's folder; when it is gone, the folders are recovered first (ARC-63). */
  async folderOf(id: string): Promise<string> {
    if (!(await this.adapter.bookmarks.folderExists(this.find(id).folderId))) await this.recover();
    return this.find(id).folderId;
  }

  /** The active Space, or undefined while there is none. */
  active(): Space | undefined {
    const { activeSpaceId, spaces } = this.state();
    const space = spaces.find((s) => s.id === activeSpaceId);
    return space && { ...space };
  }

  /** Creates a Space with its own container and bookmark folder. */
  async create({ name, color }: { name: string; color: SpaceColor }): Promise<Space> {
    const layout = this.state();
    const containerId = await this.adapter.containers.create(name, color, SPACE_CONTAINER_ICON);
    const folderId = await this.retried(() => this.adapter.bookmarks.createFolder(this.rootId(), name));
    const order = Math.max(-1, ...layout.spaces.map((s) => s.order)) + 1;
    const space: Space = { id: crypto.randomUUID(), name, color, order, containerId, folderId };
    layout.spaces.push(space);
    layout.activeSpaceId ??= space.id;
    await this.save();
    return { ...space };
  }

  /** Makes a Space of a folder that already exists, with a new container. */
  private async adoptFolder(folder: BookmarkNode): Promise<void> {
    const layout = this.state();
    const { title: name, id: folderId } = folder;
    const color = firstFreeColor(layout.spaces.map((s) => s.color));
    const containerId = await this.adapter.containers.create(name, color, SPACE_CONTAINER_ICON);
    const order = layout.spaces.length;
    const space: Space = { id: crypto.randomUUID(), name, color, order, containerId, folderId };
    layout.spaces.push(space);
    layout.activeSpaceId ??= space.id;
    await this.save();
  }

  /** Renames the Space, its container and its folder together. */
  async rename(id: string, name: string): Promise<void> {
    const space = this.find(id);
    await this.adapter.containers.update(space.containerId, { name });
    await this.retried(() => this.adapter.bookmarks.renameFolder(space.folderId, name));
    space.name = name;
    await this.save();
  }

  /** Recolours the Space and its container. */
  async recolor(id: string, color: SpaceColor): Promise<void> {
    const space = this.find(id);
    await this.adapter.containers.update(space.containerId, { color });
    space.color = color;
    await this.save();
  }

  /** Puts the Spaces in the given order; it names every Space exactly once. */
  async reorder(ids: string[]): Promise<void> {
    const { spaces } = this.state();
    const named = new Set(ids);
    if (named.size !== ids.length || ids.length !== spaces.length) {
      throw new Error("The new order must name every Space exactly once");
    }
    const ordered = ids.map((id) => this.find(id));
    ordered.forEach((space, order) => (space.order = order));
    await this.save();
  }

  /**
   * Moves a Space to `index`, its place in the order once it has moved; the
   * other Spaces keep their order around it.
   */
  async move(id: string, index: number): Promise<void> {
    const ids = this.list().map((s) => s.id);
    const from = ids.indexOf(id);
    if (from < 0) throw new Error(`No Space with id ${id}`);
    if (!Number.isInteger(index) || index < 0 || index >= ids.length) {
      throw new Error(`No place ${index} among ${ids.length} Spaces`);
    }
    ids.splice(from, 1);
    ids.splice(index, 0, id);
    await this.reorder(ids);
  }

  /**
   * Deletes a Space: closes its tabs and removes its container. Its bookmark
   * folder stays unless `deleteFolder` is true: the extension never deletes
   * bookmarks silently, so the caller asks the user first. When the Space is
   * the active one, the first other Space becomes active before its tabs
   * close, so a window never loses its last tab to the deletion.
   */
  delete(id: string, { deleteFolder = false }: { deleteFolder?: boolean } = {}): Promise<void> {
    return this.changing(() => this.deleteSpace(id, deleteFolder));
  }

  private async deleteSpace(id: string, deleteFolder: boolean): Promise<void> {
    const layout = this.state();
    const space = this.find(id);
    const { containers, bookmarks, tabList } = this.adapter;
    if (layout.activeSpaceId === id) {
      const next = this.list().find((s) => s.id !== id);
      layout.activeSpaceId = next?.id;
      await this.save();
      if (next) await this.activated(next);
    }
    for (const observer of this.observers) await observer.deleting({ ...space });
    for (const tab of await tabList.all()) {
      if (tab.containerId === space.containerId) await tabList.remove(tab.id);
    }
    if (await containers.exists(space.containerId)) await containers.remove(space.containerId);
    if (deleteFolder && (await bookmarks.folderExists(space.folderId))) {
      await bookmarks.removeFolderTree(space.folderId);
    }
    layout.spaces = layout.spaces.filter((s) => s.id !== id);
    await this.save();
  }

  /**
   * Replaces every Space with these, in their order, and makes one of them
   * active, as an import of a settings file does (ARC-114). Their folders and
   * containers must exist; the observers then show the active Space's tabs.
   */
  replaceLayout(spaces: Space[], activeSpaceId: string): Promise<void> {
    return this.changing(async () => {
      const layout = this.state();
      layout.spaces = spaces.map((space) => ({ ...space }));
      layout.activeSpaceId = activeSpaceId;
      await this.save();
      await this.activated({ ...this.find(activeSpaceId) });
    });
  }

  /** How many pinned entries the Space's folder holds, counting its folders. */
  async pinnedCount(id: string): Promise<number> {
    const tree = await this.adapter.bookmarks.subTree(this.find(id).folderId);
    const count = (node: BookmarkNode | undefined): number =>
      (node?.children ?? []).reduce((sum, child) => sum + (child.kind === "bookmark" ? 1 : count(child)), 0);
    return count(tree);
  }

  /** Makes another Space the active one; the observers then show its tabs. */
  switchTo(id: string): Promise<void> {
    return this.changing(async () => {
      const space = this.find(id);
      this.state().activeSpaceId = id;
      await this.save();
      await this.activated({ ...space });
    });
  }

  /**
   * Whether a switch or a deletion is running. Each selects tabs itself, and
   * a tab it selects is no reason to switch again (ARC-107).
   */
  switching(): boolean {
    return this.changes > 0;
  }

  private async changing(work: () => Promise<void>): Promise<void> {
    this.changes++;
    try {
      await work();
    } finally {
      this.changes--;
    }
  }

  /**
   * Finds or recreates the root folder and every Space's folder that is gone,
   * as start() does, and answers whether any was gone. Firefox's first-run
   * import of its default bookmarks erases every bookmark after start-up, the
   * root folder included (ARC-63). A folder that still exists is kept, and
   * calls that overlap share one recovery, so the root folder is never
   * created twice. Only creates; it never deletes a bookmark.
   */
  recover(): Promise<boolean> {
    this.recovering ??= this.recoverFolders().finally(() => (this.recovering = undefined));
    return this.recovering;
  }

  private async recoverFolders(): Promise<boolean> {
    const layout = this.state();
    const folderIds = () => [layout.rootFolderId, ...layout.spaces.map((s) => s.folderId)].join();
    const before = folderIds();
    layout.rootFolderId = await this.findOrCreateRoot(layout.rootFolderId);
    for (const space of layout.spaces) await this.repairFolder(space);
    if (folderIds() === before) return false;
    await this.save();
    return true;
  }

  /** Runs a bookmark call; when it fails, recovers the folders and runs it once more. */
  private async retried<T>(call: () => Promise<T>): Promise<T> {
    try {
      return await call();
    } catch {
      await this.recover();
      return call();
    }
  }

  private async activated(space: Space): Promise<void> {
    for (const observer of this.observers) await observer.activated(space);
  }

  private async repair(space: Space): Promise<void> {
    const { containers } = this.adapter;
    if (!(await containers.exists(space.containerId))) {
      space.containerId = await containers.create(space.name, space.color, SPACE_CONTAINER_ICON);
    }
    await this.repairFolder(space);
  }

  private async repairFolder(space: Space): Promise<void> {
    const { bookmarks } = this.adapter;
    if (!(await bookmarks.folderExists(space.folderId))) {
      space.folderId = await bookmarks.createFolder(this.rootId(), space.name);
    }
  }

  private find(id: string): Space {
    const space = this.state().spaces.find((s) => s.id === id);
    if (!space) throw new Error(`No Space with id ${id}`);
    return space;
  }

  private rootId(): string {
    const { rootFolderId } = this.state();
    if (rootFolderId === undefined) throw new Error("The root folder is unknown");
    return rootFolderId;
  }

  private async save(): Promise<void> {
    await writeLayout(this.adapter.storage, this.state());
  }

  private state(): StoredSpaces {
    if (!this.layout) throw new Error("Spaces.start() has not finished");
    return this.layout;
  }

  /** The stored root folder by its id, else one titled "Spaces", else a new one. */
  private async findOrCreateRoot(storedId: string | undefined): Promise<string> {
    const { bookmarks } = this.adapter;
    if (storedId !== undefined && (await bookmarks.folderExists(storedId))) return storedId;
    const other = await bookmarks.otherBookmarksId();
    return (
      (await bookmarks.findFolder(other, ROOT_FOLDER_TITLE)) ??
      (await bookmarks.createFolder(other, ROOT_FOLDER_TITLE))
    );
  }
}
