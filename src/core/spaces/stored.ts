// The Spaces' layout in storage.local: one key, written whole after every
// change, so a reader never sees half of a change (factory/decisions, ARC-19).

import { SPACE_COLORS, type SpaceColor, type StorageAdapter } from "../adapter";

export const STORAGE_KEY = "spaces";
export const LAYOUT_VERSION = 1;

export interface Space {
  /** The core's own id for the Space, stable for its life. */
  id: string;
  name: string;
  color: SpaceColor;
  /** Position among the Spaces, from 0; the sidebar shows them in this order. */
  order: number;
  /** The Space's container, Firefox's `cookieStoreId`. */
  containerId: string;
  /** The Space's bookmark folder, inside the root folder "Spaces". */
  folderId: string;
}

export interface StoredSpaces {
  version: typeof LAYOUT_VERSION;
  /** The root folder "Spaces" in Other Bookmarks. */
  rootFolderId: string | undefined;
  activeSpaceId: string | undefined;
  spaces: Space[];
}

export const emptyLayout = (): StoredSpaces => ({
  version: LAYOUT_VERSION,
  rootFolderId: undefined,
  activeSpaceId: undefined,
  spaces: [],
});

const isString = (value: unknown): value is string => typeof value === "string";

function isSpace(value: unknown): value is Space {
  if (typeof value !== "object" || value === null) return false;
  const space = value as Record<string, unknown>;
  return (
    isString(space.id) &&
    isString(space.name) &&
    (SPACE_COLORS as readonly unknown[]).includes(space.color) &&
    typeof space.order === "number" &&
    isString(space.containerId) &&
    isString(space.folderId)
  );
}

/** Reads the layout; anything unreadable counts as no Spaces yet. */
export async function readLayout(storage: StorageAdapter): Promise<StoredSpaces> {
  const value = (await storage.get(STORAGE_KEY)) as Partial<StoredSpaces> | undefined;
  if (typeof value !== "object" || value === null || value.version !== LAYOUT_VERSION) {
    return emptyLayout();
  }
  return {
    version: LAYOUT_VERSION,
    rootFolderId: isString(value.rootFolderId) ? value.rootFolderId : undefined,
    activeSpaceId: isString(value.activeSpaceId) ? value.activeSpaceId : undefined,
    spaces: Array.isArray(value.spaces) ? value.spaces.filter(isSpace) : [],
  };
}

export async function writeLayout(storage: StorageAdapter, layout: StoredSpaces): Promise<void> {
  await storage.set(STORAGE_KEY, layout);
}
