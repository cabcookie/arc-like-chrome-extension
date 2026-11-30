// Spaces in the core: each Space owns one container and one bookmark folder
// under the root folder "Spaces" in Other Bookmarks (GENESIS.md, requirement 9).
// Every browser call goes through the adapter.

import type { BrowserAdapter } from "../adapter";
import { readLayout, writeLayout, type Space, type StoredSpaces } from "./stored";

export const ROOT_FOLDER_TITLE = "Spaces";

export class Spaces {
  private layout: StoredSpaces | undefined;

  constructor(private readonly adapter: BrowserAdapter) {}

  /** Loads the Spaces and finds or creates the root folder. Call once, first. */
  async start(): Promise<void> {
    const layout = await readLayout(this.adapter.storage);
    layout.rootFolderId = await this.findOrCreateRoot(layout.rootFolderId);
    this.layout = layout;
    await writeLayout(this.adapter.storage, layout);
  }

  /** The Spaces in their order. */
  list(): Space[] {
    return [...this.state().spaces].sort((a, b) => a.order - b.order);
  }

  /** The active Space, or undefined while there is none. */
  active(): Space | undefined {
    const { activeSpaceId, spaces } = this.state();
    return spaces.find((s) => s.id === activeSpaceId);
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
