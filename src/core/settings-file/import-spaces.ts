// The Spaces of an imported settings file (ARC-114, choice 54). The import
// adds the file's Spaces to the ones here: each finds its bookmark folder by
// id, else the folder directly in "Spaces" of a Space here of its name, else
// a free folder of its name there, else a new empty one; and its container by
// id while Firefox still has it and no other Space uses it, else a new one. A
// Space here that has the file's folder keeps its id and takes the file's
// name, colour and order, so the same file imported twice changes nothing
// more. It also takes the file's container, and its own is deleted, while no
// tab is open in its own, as after a reinstall whose first start made it a new
// one (ARC-118). A Space here that the file does not name stays, after the
// file's Spaces, while it holds a pinned or an open tab; one that holds
// neither is deleted with its empty folder and its container. No bookmark is
// moved, renamed or deleted.
//
// planSpaces only reads, so the import checks everything before it writes;
// applySpaces then writes the plan.

import type { BookmarkNode, BrowserAdapter } from "../adapter";
import { SPACE_CONTAINER_ICON, type Spaces } from "../spaces/spaces";
import type { Space } from "../spaces/stored";

/** A file's Space as it will be here: its folder and container, when one is there already. */
interface PlannedSpace {
  space: Omit<Space, "folderId" | "containerId">;
  folderId: string | undefined;
  containerId: string | undefined;
}

export interface SpacePlan {
  /** The file's Spaces, in the file's order. */
  imported: PlannedSpace[];
  /** The id the file's active Space gets here. */
  activeSpaceId: string;
  /** The Spaces here the file does not name that hold a pinned or an open tab. */
  kept: Space[];
  /** The Spaces here the file does not name that hold nothing. */
  deleted: Space[];
  /** The empty containers of Spaces here that take the file's container instead. */
  replacedContainers: string[];
}

const folderChildren = (root: BookmarkNode | undefined) => (root?.children ?? []).filter((node) => node.kind === "folder");

/** Plans the import of the file's Spaces, in their order, without writing anything. */
export async function planSpaces(
  adapter: BrowserAdapter,
  spaces: Spaces,
  file: Space[],
  fileActiveId: string,
): Promise<SpacePlan> {
  const { bookmarks, containers, tabList } = adapter;
  const here = spaces.list();
  const tabs = await tabList.all();
  const claimed = new Set(here.map((space) => space.folderId));
  // Folders by id first, so a folder found by name is never one a later Space names by id.
  const byId = await Promise.all(file.map(async (space) => ((await bookmarks.folderExists(space.folderId)) ? space.folderId : undefined)));
  for (const id of byId) if (id) claimed.add(id);
  const inRoot = folderChildren(await bookmarks.subTree(spaces.rootFolderId()));
  const free = inRoot.filter((folder) => !claimed.has(folder.id));
  const named = here.filter((s) => !byId.includes(s.folderId) && inRoot.some((folder) => folder.id === s.folderId));
  const usedContainers = new Set(here.map((space) => space.containerId));
  const hereIds = new Set(here.map((space) => space.id));
  const matched = new Set<string>();
  const imported: PlannedSpace[] = [];
  const replacedContainers: string[] = [];
  const ids = new Map<string, string>();
  for (const [index, space] of file.entries()) {
    let folderId = byId[index];
    if (folderId === undefined) {
      const found = named.findIndex((s) => s.name === space.name);
      if (found >= 0) folderId = named.splice(found, 1)[0]!.folderId;
    }
    if (folderId === undefined) {
      const found = free.findIndex((folder) => folder.title === space.name);
      if (found >= 0) folderId = free.splice(found, 1)[0]!.id;
    }
    const match = here.find((s) => s.folderId === folderId);
    let containerId = match?.containerId;
    const ownIsEmpty = !match || !tabs.some((tab) => tab.containerId === match.containerId);
    if (ownIsEmpty && !usedContainers.has(space.containerId) && (await containers.exists(space.containerId))) {
      if (match) replacedContainers.push(match.containerId);
      containerId = space.containerId;
      usedContainers.add(containerId);
    }
    if (match) matched.add(match.id);
    const id = match?.id ?? (hereIds.has(space.id) ? crypto.randomUUID() : space.id);
    ids.set(space.id, id);
    imported.push({ space: { id, name: space.name, color: space.color, order: index }, folderId, containerId });
  }
  const kept: Space[] = [];
  const deleted: Space[] = [];
  for (const space of here.filter((s) => !matched.has(s.id))) {
    const holdsBookmarks = ((await bookmarks.subTree(space.folderId))?.children?.length ?? 0) > 0;
    const holdsTabs = tabs.some((tab) => tab.containerId === space.containerId);
    (holdsBookmarks || holdsTabs ? kept : deleted).push(space);
  }
  return { imported, activeSpaceId: ids.get(fileActiveId)!, kept, deleted, replacedContainers };
}

/** Writes the plan: new folders and containers, the Spaces' layout, and the deletions. */
export async function applySpaces(adapter: BrowserAdapter, spaces: Spaces, plan: SpacePlan): Promise<void> {
  const { bookmarks, containers } = adapter;
  const layout: Space[] = [];
  for (const { space, folderId, containerId } of plan.imported) {
    const { name, color } = space;
    const folder = folderId ?? (await bookmarks.createFolder(spaces.rootFolderId(), name));
    let container = containerId;
    if (container === undefined) container = await containers.create(name, color, SPACE_CONTAINER_ICON);
    else await containers.update(container, { name, color });
    layout.push({ ...space, folderId: folder, containerId: container });
  }
  const after = [...plan.kept, ...plan.deleted].map((space, index) => ({ ...space, order: layout.length + index }));
  await spaces.replaceLayout([...layout, ...after], plan.activeSpaceId);
  for (const container of plan.replacedContainers) await containers.remove(container);
  for (const space of plan.deleted) {
    await spaces.delete(space.id);
    if (await bookmarks.folderExists(space.folderId)) await bookmarks.remove(space.folderId);
  }
}
