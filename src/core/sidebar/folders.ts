// Which folders the user collapsed in the sidebar, in one storage.local key
// written whole after every change, so they stay collapsed across a restart
// (ARC-33). Every other folder is expanded.

import type { StorageAdapter } from "../adapter";

export const FOLDERS_KEY = "folders";
export const FOLDERS_VERSION = 1;

interface StoredFolders {
  version: typeof FOLDERS_VERSION;
  collapsed: string[];
}

export class FolderState {
  private collapsed = new Set<string>();

  constructor(private readonly storage: StorageAdapter) {}

  /** Reads the stored state; anything unreadable counts as every folder expanded. */
  async start(): Promise<void> {
    const value = (await this.storage.get(FOLDERS_KEY)) as Partial<StoredFolders> | undefined;
    if (typeof value !== "object" || value === null || value.version !== FOLDERS_VERSION) return;
    const ids = Array.isArray(value.collapsed) ? value.collapsed : [];
    this.collapsed = new Set(ids.filter((id): id is string => typeof id === "string"));
  }

  /** The ids of the collapsed folders. */
  list(): string[] {
    return [...this.collapsed];
  }

  async setOpen(folderId: string, open: boolean): Promise<void> {
    if (open) this.collapsed.delete(folderId);
    else this.collapsed.add(folderId);
    await this.save();
  }

  /** Collapses exactly these folders and expands every other, as an import of a settings file does (ARC-114). */
  async replace(collapsed: string[]): Promise<void> {
    this.collapsed = new Set(collapsed);
    await this.save();
  }

  private async save(): Promise<void> {
    const stored: StoredFolders = { version: FOLDERS_VERSION, collapsed: this.list() };
    await this.storage.set(FOLDERS_KEY, stored);
  }
}
