// Bookmark folders through Firefox's bookmarks API.

import type { BookmarkAdapter, BookmarkListener, BookmarkNode } from "../../core/adapter";
import { firefox, isFolder } from "./firefox";

/** Firefox's fixed id of the "Other Bookmarks" folder. */
const OTHER_BOOKMARKS_ID = "unfiled_____";

export class FirefoxBookmarks implements BookmarkAdapter {
  async otherBookmarksId(): Promise<string> {
    return OTHER_BOOKMARKS_ID;
  }

  async findFolder(parentId: string, title: string): Promise<string | undefined> {
    const children = await firefox.bookmarks.getChildren(parentId);
    return children.find((node) => isFolder(node) && node.title === title)?.id;
  }

  async createFolder(parentId: string, title: string): Promise<string> {
    const folder = await firefox.bookmarks.create({ parentId, title, type: "folder" });
    return folder.id;
  }

  async renameFolder(id: string, title: string): Promise<void> {
    await firefox.bookmarks.update(id, { title });
  }

  async removeFolderTree(id: string): Promise<void> {
    await firefox.bookmarks.removeTree(id);
  }

  async folderExists(id: string): Promise<boolean> {
    // get() rejects for an id that names no bookmark.
    return firefox.bookmarks.get(id).then(
      ([node]) => node !== undefined && isFolder(node),
      () => false,
    );
  }

  async subTree(id: string): Promise<BookmarkNode | undefined> {
    void id;
    throw new Error("Not built yet");
  }

  async move(id: string, destination: { parentId: string; index?: number }): Promise<void> {
    void id, destination;
    throw new Error("Not built yet");
  }

  onChanged(listener: BookmarkListener): void {
    void listener;
  }
}
