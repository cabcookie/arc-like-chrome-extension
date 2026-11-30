// Bookmark folders through Firefox's bookmarks API.

import type {
  BookmarkAdapter,
  BookmarkListener,
  BookmarkNode,
  CreatedBookmark,
  RemovedBookmark,
} from "../../core/adapter";
import { firefox, isFolder, type BookmarkTreeNode } from "./firefox";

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

  async updateBookmark(id: string, changes: { title: string; url?: string }): Promise<void> {
    await firefox.bookmarks.update(id, changes);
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
    // getSubTree() rejects for an id that names no bookmark.
    return firefox.bookmarks.getSubTree(id).then(
      ([node]) => node && toNode(node),
      () => undefined,
    );
  }

  async tree(): Promise<BookmarkNode> {
    const [root] = await firefox.bookmarks.getTree();
    if (!root) throw new Error("Firefox gave no bookmark tree");
    return toNode(root);
  }

  async remove(id: string): Promise<void> {
    // remove() rejects for a folder that is not empty.
    await firefox.bookmarks.remove(id);
  }

  async create(bookmark: { parentId: string; index?: number; title: string; url: string }): Promise<string> {
    return (await firefox.bookmarks.create(bookmark)).id;
  }

  async move(id: string, destination: { parentId: string; index?: number }): Promise<void> {
    await firefox.bookmarks.move(id, destination);
  }

  onChanged(listener: BookmarkListener): void {
    const { onCreated, onChanged, onMoved, onRemoved } = firefox.bookmarks;
    onCreated.addListener(() => listener([]));
    onChanged.addListener(() => listener([]));
    onMoved.addListener(() => listener([]));
    onRemoved.addListener((_id, { node }) => listener(idsIn(node)));
  }

  onCreated(listener: (bookmark: CreatedBookmark) => void): void {
    firefox.bookmarks.onCreated.addListener((id, node) => {
      if (kindOf(node) !== "bookmark" || node.url === undefined) return;
      const { parentId = "", title } = node;
      listener({ id, parentId, title, url: node.url, dateAdded: node.dateAdded ?? 0 });
    });
  }

  onRemoved(listener: (removed: RemovedBookmark) => void): void {
    firefox.bookmarks.onRemoved.addListener((id, { parentId, index, node }) => {
      const removed: RemovedBookmark = { id, parentId, index, title: node.title, removedIds: idsIn(node) };
      if (kindOf(node) === "bookmark" && node.url !== undefined) removed.url = node.url;
      listener(removed);
    });
  }
}

function kindOf(node: BookmarkTreeNode): BookmarkNode["kind"] {
  if (node.type !== undefined) return node.type;
  return node.url === undefined ? "folder" : "bookmark";
}

function toNode(node: BookmarkTreeNode): BookmarkNode {
  const { id, parentId, title } = node;
  const kind = kindOf(node);
  if (kind === "bookmark") return { id, parentId, title, kind, url: node.url };
  if (kind === "separator") return { id, parentId, title, kind };
  return { id, parentId, title, kind, children: (node.children ?? []).map(toNode) };
}

/** The node's id and the ids of everything below it. */
const idsIn = (node: BookmarkTreeNode): string[] => [node.id, ...(node.children ?? []).flatMap(idsIn)];
