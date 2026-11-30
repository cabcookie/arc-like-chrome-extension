// The parts of Firefox's WebExtension API the adapter uses, typed as Firefox
// documents them. WXT's `browser` is typed after Chrome's API, which has no
// containers and no bookmark `type`.

import { browser } from "wxt/browser";
import type { SpaceColor } from "../../core/adapter";

interface ContextualIdentity {
  cookieStoreId: string;
  name: string;
  color: string;
  icon: string;
}

interface BookmarkTreeNode {
  id: string;
  parentId?: string;
  title: string;
  url?: string;
  type?: "bookmark" | "folder" | "separator";
}

export interface Firefox {
  runtime: {
    onMessage: { addListener(listener: (message: unknown) => Promise<unknown> | undefined): void };
  };
  contextualIdentities: {
    create(details: { name: string; color: SpaceColor; icon: string }): Promise<ContextualIdentity>;
    update(cookieStoreId: string, details: { name?: string; color?: SpaceColor }): Promise<ContextualIdentity>;
    remove(cookieStoreId: string): Promise<ContextualIdentity>;
    get(cookieStoreId: string): Promise<ContextualIdentity>;
  };
  bookmarks: {
    getChildren(id: string): Promise<BookmarkTreeNode[]>;
    create(details: { parentId: string; title: string; type: "folder" }): Promise<BookmarkTreeNode>;
    update(id: string, changes: { title: string }): Promise<BookmarkTreeNode>;
    removeTree(id: string): Promise<void>;
    get(id: string): Promise<BookmarkTreeNode[]>;
  };
  storage: {
    local: {
      get(key: string): Promise<Record<string, unknown>>;
      set(items: Record<string, unknown>): Promise<void>;
    };
  };
}

export const firefox = browser as unknown as Firefox;

/** Whether a node is a folder; Firefox gives a `type`, other browsers only a missing URL. */
export const isFolder = (node: BookmarkTreeNode): boolean =>
  node.type !== undefined ? node.type === "folder" : node.url === undefined;
