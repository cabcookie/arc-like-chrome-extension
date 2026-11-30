// The one interface between the browser-agnostic core and the browser.
// Each browser gets one implementation in src/adapters/; the core sees only
// this interface, so a Chrome port swaps the adapter and keeps the core.

import type { TabListAdapter } from "./tabs/adapter";

/**
 * Handles a message from the sidebar. Returns a promise of the answer, or
 * `undefined` when the message is not for this handler.
 */
export type MessageHandler = (message: unknown) => Promise<unknown> | undefined;

/** The colours a Firefox container can take; a Space has the same. */
export const SPACE_COLORS = [
  "blue",
  "turquoise",
  "green",
  "yellow",
  "orange",
  "red",
  "pink",
  "purple",
  "toolbar",
] as const;

export type SpaceColor = (typeof SPACE_COLORS)[number];

/** Containers: the cookie stores that keep Spaces apart. */
export interface ContainerAdapter {
  /** Creates a container and returns its id (Firefox's `cookieStoreId`). */
  create(name: string, color: SpaceColor, icon: string): Promise<string>;
  update(id: string, changes: { name?: string; color?: SpaceColor }): Promise<void>;
  remove(id: string): Promise<void>;
  exists(id: string): Promise<boolean>;
}

/** Bookmark folders. The core touches no bookmark outside its own folders. */
export interface BookmarkAdapter {
  /** The id of the browser's "Other Bookmarks" folder. */
  otherBookmarksId(): Promise<string>;
  /** The id of a folder with this title directly inside the parent, if any. */
  findFolder(parentId: string, title: string): Promise<string | undefined>;
  createFolder(parentId: string, title: string): Promise<string>;
  renameFolder(id: string, title: string): Promise<void>;
  /** Removes a folder with everything in it. */
  removeFolderTree(id: string): Promise<void>;
  /** Whether a folder with this id exists. */
  folderExists(id: string): Promise<boolean>;
}

/** The extension's local storage (`storage.local` in Firefox). */
export interface StorageAdapter {
  get(key: string): Promise<unknown>;
  set(key: string, value: unknown): Promise<void>;
}

export interface BrowserAdapter {
  /** Registers the handler for messages the sidebar sends to the core. */
  onMessage(handler: MessageHandler): void;
  readonly containers: ContainerAdapter;
  readonly bookmarks: BookmarkAdapter;
  readonly storage: StorageAdapter;
  readonly tabList: TabListAdapter;
}
