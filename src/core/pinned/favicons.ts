// The favicon each pinned entry's bound tab last showed, so a closed entry
// keeps it (ARC-68). One storage.local key, written whole after every change,
// keyed by the entry's bookmark id; the bookmark itself never changes
// (principle 1). Only a data: image the tab already holds is kept, so nothing
// is ever fetched (principles 2 and 3, ARC-33).

import type { BookmarkAdapter, StorageAdapter } from "../adapter";
import type { PinnedFolder } from "./tree";

export const FAVICONS_KEY = "favicons";
export const FAVICONS_VERSION = 1;
/** The longest data: URL kept, in characters: a 32 × 32 icon fits many times over. */
export const FAVICON_MAX_LENGTH = 8192;

interface StoredFavicons {
  version: typeof FAVICONS_VERSION;
  icons: Record<string, string>;
}

/** Whether a tab's favicon may be kept: a data: image no longer than the cap. */
export function keepable(url: string | undefined): url is string {
  return url !== undefined && url.startsWith("data:image/") && url.length <= FAVICON_MAX_LENGTH;
}

export class Favicons {
  private icons = new Map<string, string>();
  private writing: Promise<void> = Promise.resolve();

  constructor(
    private readonly storage: StorageAdapter,
    private readonly bookmarks: BookmarkAdapter,
  ) {}

  /** Reads the stored icons and drops those whose entry was deleted while the extension did not run. */
  async start(): Promise<void> {
    const value = (await this.storage.get(FAVICONS_KEY)) as Partial<StoredFavicons> | undefined;
    if (typeof value !== "object" || value === null || value.version !== FAVICONS_VERSION) return;
    const icons = typeof value.icons === "object" && value.icons !== null ? value.icons : {};
    const gone: string[] = [];
    for (const [entryId, url] of Object.entries(icons)) {
      if (!keepable(url)) continue;
      if ((await this.bookmarks.subTree(entryId))?.kind === "bookmark") this.icons.set(entryId, url);
      else gone.push(entryId);
    }
    if (gone.length > 0) await this.save();
  }

  /** The icon kept for the entry, if any. */
  get(entryId: string): string | undefined {
    return this.icons.get(entryId);
  }

  /**
   * Keeps the favicon of every open entry in the tree whose bound tab shows
   * the entry's own page and holds a data: image; a drifted tab's icon is
   * another page's and is left out.
   */
  async keepFrom(tree: PinnedFolder, favicon: (tabId: number) => string | undefined): Promise<void> {
    let changed = false;
    const walk = (folder: PinnedFolder) => {
      for (const node of folder.children) {
        if (node.kind === "folder") walk(node);
        else if (node.open && !node.drifted && node.tabId !== undefined) {
          const url = favicon(node.tabId);
          if (keepable(url) && this.icons.get(node.id) !== url) {
            this.icons.set(node.id, url);
            changed = true;
          }
        }
      }
    };
    walk(tree);
    if (changed) await this.save();
  }

  /** Drops the icons of deleted entries. */
  async drop(entryIds: string[]): Promise<void> {
    let changed = false;
    for (const id of entryIds) changed = this.icons.delete(id) || changed;
    if (changed) await this.save();
  }

  /** Writes the icons as they are when the write runs, one write after the other. */
  private save(): Promise<void> {
    this.writing = this.writing
      .catch(() => undefined)
      .then(() => {
        const stored: StoredFavicons = { version: FAVICONS_VERSION, icons: Object.fromEntries(this.icons) };
        return this.storage.set(FAVICONS_KEY, stored);
      });
    return this.writing;
  }
}
