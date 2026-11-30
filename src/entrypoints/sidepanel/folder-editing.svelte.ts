// The folder actions while the user picks and names (ARC-48): which menu is
// open, which folder is being named, which delete waits for a yes. This is
// the panel's passing state only; every change goes to the core as a
// request, and the tree the core sends back shows it.

import type { CreateFolderRequest, DeleteFolderRequest, RenameFolderRequest, SetFolderOpenRequest } from "../../core/sidebar/messages";
import type { PinnedFolder } from "../../core/pinned/tree";
import type { MenuItem } from "./menu-item";
import { pinnedIn } from "./folder-words";

type FolderRequest = CreateFolderRequest | RenameFolderRequest | DeleteFolderRequest | SetFolderOpenRequest;

/** A folder being named: a new one inside `parentId`, or one being renamed. */
export type Naming = { kind: "new"; parentId: string } | { kind: "rename"; id: string; title: string };

export class FolderEditing {
  /** The open menu: where it is, and the folder it acts on, if any. */
  menu: { x: number; y: number; folder: PinnedFolder | undefined } | undefined = $state.raw();
  naming: Naming | undefined = $state.raw();
  /** The folder whose delete waits for the user's yes. */
  confirming: PinnedFolder | undefined = $state.raw();

  constructor(
    /** The active Space's folder, as the core sent it last. */
    private readonly root: () => PinnedFolder | undefined,
    /** Whether the user collapsed a folder. */
    private readonly isCollapsed: (folderId: string) => boolean,
    private readonly send: (request: FolderRequest) => void,
  ) {}

  /** Opens the menu of a folder, or with `folder` undefined the one for a folder at the top. */
  openMenu(folder: PinnedFolder | undefined, x: number, y: number): void {
    this.menu = { x, y, folder };
  }

  closeMenu(): void {
    this.menu = undefined;
  }

  /** The open menu's items. */
  items(): MenuItem[] {
    const folder = this.menu?.folder;
    const parentId = folder?.id ?? this.root()?.id;
    const create: MenuItem = { label: "New folder", run: () => parentId && this.startNew(parentId) };
    if (!folder) return [create];
    return [
      create,
      { label: "Rename folder", run: () => this.startRename(folder) },
      "line",
      { label: "Delete folder", destructive: true, run: () => this.delete(folder) },
    ];
  }

  /** Rename folder, a double-click or F2 (ARC-72): the folder's name in its row's field. */
  startRename(folder: PinnedFolder): void {
    this.naming = { kind: "rename", id: folder.id, title: folder.title };
  }

  /** Whether a new folder is being named inside this folder. */
  newIn(folderId: string): boolean {
    return this.naming?.kind === "new" && this.naming.parentId === folderId;
  }

  /** The old name while this folder is being renamed. */
  renaming(folderId: string): string | undefined {
    return this.naming?.kind === "rename" && this.naming.id === folderId ? this.naming.title : undefined;
  }

  /** Enter in the name field: creates the new folder, or renames the folder. */
  name(title: string): void {
    const naming = this.naming;
    this.naming = undefined;
    if (naming?.kind === "new") this.send({ type: "createFolder", parentId: naming.parentId, title });
    if (naming?.kind === "rename" && title !== naming.title) this.send({ type: "renameFolder", id: naming.id, title });
  }

  cancelNaming(): void {
    this.naming = undefined;
  }

  /** The red button of the confirmation. */
  confirmDelete(): void {
    const folder = this.confirming;
    this.confirming = undefined;
    if (folder) this.send({ type: "deleteFolder", id: folder.id, confirmed: true });
  }

  cancelDelete(): void {
    this.confirming = undefined;
  }

  /** A new folder goes inside the folder, and the folder opens to show it. */
  private startNew(parentId: string): void {
    if (parentId !== this.root()?.id && this.isCollapsed(parentId)) {
      this.send({ type: "setFolderOpen", folderId: parentId, open: true });
    }
    this.naming = { kind: "new", parentId };
  }

  /** An empty folder goes at once; one that holds pinned entries asks first. */
  private delete(folder: PinnedFolder): void {
    if (pinnedIn(folder).count === 0) this.send({ type: "deleteFolder", id: folder.id });
    else this.confirming = folder;
  }
}
