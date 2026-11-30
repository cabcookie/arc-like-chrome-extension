// Importing a bookmark folder into a Space (requirement 9, ARC-59; choices 15
// to 17 of docs/design/sidebar.md). The folder's bookmarks and subfolders are
// copied to the end of the Space's folder; the folder itself is only read, so
// the user's bookmarks outside "Spaces" never change (principle 1).

import type { BookmarkAdapter, BookmarkNode } from "../adapter";
import { UNDO_MS } from "./undo";

/** A folder the import card lists, with the folders inside it. */
export interface ImportFolder {
  id: string;
  title: string;
  /** The bookmarks in it and in the folders inside it, as many as an import copies. */
  count: number;
  children: ImportFolder[];
}

/** One import, until its undo ends. */
export interface Imported {
  importId: string;
  /** The Space's folder the copies went to. */
  spaceFolderId: string;
  /** Every node the import created, in the order it created them. */
  created: { id: string; folder: boolean }[];
  /** How many bookmarks it copied. */
  count: number;
  /** When the undo ends, in milliseconds since the epoch. */
  until: number;
}

/**
 * Whether an import copies the node: bookmarks and folders, but no separator
 * and no smart folder (a `place:` query), which the sidebar cannot show.
 */
const copied = (node: BookmarkNode): boolean =>
  node.kind === "folder" || (node.kind === "bookmark" && node.url !== undefined && !node.url.startsWith("place:"));

/** The bookmarks an import of the folder copies, the folder `skip` ("Spaces") left out. */
function countIn(folder: BookmarkNode, skip: string): number {
  let count = 0;
  for (const child of folder.children ?? []) {
    if (child.id === skip || !copied(child)) continue;
    count += child.kind === "folder" ? countIn(child, skip) : 1;
  }
  return count;
}

function toImportFolder(folder: BookmarkNode, skip: string): ImportFolder {
  const children = (folder.children ?? [])
    .filter((child) => child.kind === "folder" && child.id !== skip)
    .map((child) => toImportFolder(child, skip));
  return { id: folder.id, title: folder.title, count: countIn(folder, skip), children };
}

/**
 * Every folder below the browser's root folder, in the browser's order, with
 * the folders inside each; the folder `skip` ("Spaces") and everything in it
 * are left out, so one Space never copies from another.
 */
export function importableFolders(root: BookmarkNode, skip: string): ImportFolder[] {
  return toImportFolder(root, skip).children;
}

/**
 * The folder with this id, found below the browser's root folder but neither
 * the folder `skip` ("Spaces") nor inside it; anything else is refused.
 */
export function importableFolder(root: BookmarkNode, id: string, skip: string): BookmarkNode {
  const search = (node: BookmarkNode): BookmarkNode | undefined => {
    for (const child of node.children ?? []) {
      if (child.id === skip) continue;
      if (child.id === id) return child;
      const inside = search(child);
      if (inside) return inside;
    }
    return undefined;
  };
  const folder = search(root);
  if (!folder) throw new Error(`${id} is no bookmark folder outside "Spaces"`);
  if (folder.kind !== "folder") throw new Error(`${id} is a bookmark, not a folder`);
  return folder;
}

/**
 * Copies the folder's bookmarks and subfolders, in order, to the end of the
 * folder `parentId`, one after the other. Returns every node created, in
 * order, and the number of bookmarks copied. The source is only read.
 */
export async function copyContents(
  bookmarks: BookmarkAdapter,
  source: BookmarkNode,
  parentId: string,
  skip: string,
  /** Hears of each bookmark created, before the browser reports it. */
  onBookmark: (id: string) => void,
): Promise<{ created: Imported["created"]; count: number }> {
  const created: Imported["created"] = [];
  let count = 0;
  const copy = async (folder: BookmarkNode, into: string): Promise<void> => {
    for (const child of folder.children ?? []) {
      if (child.id === skip || !copied(child)) continue;
      if (child.kind === "folder") {
        const id = await bookmarks.createFolder(into, child.title);
        created.push({ id, folder: true });
        await copy(child, id);
      } else {
        const id = await bookmarks.create({ parentId: into, title: child.title, url: child.url! });
        onBookmark(id);
        created.push({ id, folder: false });
        count++;
      }
    }
  };
  await copy(source, parentId);
  return { created, count };
}

/**
 * Deletes the copies an import made, and nothing else: only those still
 * inside the Space's folder, and a copied folder only once it is empty, so
 * what the user put into it meanwhile stays, with the folder.
 */
export async function deleteCopies(bookmarks: BookmarkAdapter, imported: Imported): Promise<void> {
  const space = await bookmarks.subTree(imported.spaceFolderId);
  const inside = new Set<string>();
  const collect = (node: BookmarkNode) => {
    for (const child of node.children ?? []) {
      inside.add(child.id);
      collect(child);
    }
  };
  if (space) collect(space);
  // Children were created after their folder, so the reverse order empties a folder before it goes.
  for (const { id, folder } of [...imported.created].reverse()) {
    if (!inside.has(id)) continue;
    if (folder && ((await bookmarks.subTree(id))?.children?.length ?? 0) > 0) continue;
    await bookmarks.remove(id);
  }
}

/** The imports that can still be undone, by import id; each for 5 seconds, as an unpin. */
export class ImportUndos {
  private readonly imports = new Map<string, Imported>();
  private next = 1;

  /** Keeps the import for its undo, and returns it with its id and the end of its undo. */
  add(spaceFolderId: string, copies: { created: Imported["created"]; count: number }, now: number): Imported {
    this.drop(now);
    const imported: Imported = { importId: `import-${this.next++}`, spaceFolderId, ...copies, until: now + UNDO_MS };
    this.imports.set(imported.importId, imported);
    return imported;
  }

  /** Takes the import out, once; undefined when there is none or its time is up. */
  take(importId: string, now: number): Imported | undefined {
    this.drop(now);
    const imported = this.imports.get(importId);
    this.imports.delete(importId);
    return imported;
  }

  private drop(now: number): void {
    for (const [id, imported] of this.imports) if (imported.until < now) this.imports.delete(id);
  }
}
