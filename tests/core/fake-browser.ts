import type {
  BookmarkAdapter,
  BookmarkListener,
  BookmarkNode,
  BrowserAdapter,
  ContainerAdapter,
  MessageHandler,
  SidebarPort,
  SpaceColor,
  StorageAdapter,
  TabAdapter,
} from "../../src/core/adapter";
import { FakeTabs, FakeTabAdapter } from "./fake-tabs";
import type { TabListAdapter } from "../../src/core/tabs/adapter";
import { FakeTabList, FakeTabListAdapter } from "./fake-tab-list";

export const OTHER_BOOKMARKS = "unfiled_____";

interface FakeContainer {
  name: string;
  color: SpaceColor;
  icon: string;
}

export interface FakeNode {
  id: string;
  parentId: string | undefined;
  title: string;
  /** A bookmark has a URL; a folder has none. */
  url?: string;
}

/**
 * A browser with no browser behind it: containers, bookmarks and storage held
 * in memory. Several FakeAdapters can share one FakeBrowser, which is how a
 * test restarts the core.
 */
export class FakeBrowser {
  containers = new Map<string, FakeContainer>();
  nodes = new Map<string, FakeNode>();
  storage = new Map<string, unknown>();
  tabList = new FakeTabList();
  tabs = new FakeTabs(this);
  bookmarkListeners: BookmarkListener[] = [];
  separators = new Set<string>();
  /** Each node's place among its siblings: they are listed by it. */
  private positions = new Map<string, number>();
  private nextId = 1;

  constructor() {
    this.nodes.set(OTHER_BOOKMARKS, {
      id: OTHER_BOOKMARKS,
      parentId: "root________",
      title: "Other Bookmarks",
    });
  }

  newId(prefix: string): string {
    return `${prefix}${this.nextId++}`;
  }

  /** Adds a node at the end of the parent, as the user would, outside the extension. */
  add(parentId: string, title: string, url?: string): string {
    const id = this.newId("bm");
    this.positions.set(id, this.children(parentId).length);
    this.nodes.set(id, { id, parentId, title, url });
    this.bookmarksChanged([]);
    return id;
  }

  /** Adds a separator at the end of the parent, as the user would. */
  addSeparator(parentId: string): string {
    const id = this.add(parentId, "");
    this.separators.add(id);
    return id;
  }

  children(parentId: string): FakeNode[] {
    return [...this.nodes.values()]
      .filter((n) => n.parentId === parentId)
      .sort((a, b) => (this.positions.get(a.id) ?? 0) - (this.positions.get(b.id) ?? 0));
  }

  /** Renames a node, as the user would. */
  rename(id: string, title: string): void {
    this.nodes.get(id)!.title = title;
    this.bookmarksChanged([]);
  }

  /** Moves a node into a folder at an index (at its end without one). */
  move(id: string, parentId: string, index?: number): void {
    const node = this.nodes.get(id)!;
    const from = this.children(node.parentId!).filter((n) => n.id !== id);
    from.forEach((n, i) => this.positions.set(n.id, i));
    const to = this.children(parentId).filter((n) => n.id !== id);
    to.splice(index ?? to.length, 0, node);
    node.parentId = parentId;
    to.forEach((n, i) => this.positions.set(n.id, i));
    this.bookmarksChanged([]);
  }

  /** Removes a node and everything below it, as the user would. */
  removeTree(id: string): void {
    const removed: string[] = [];
    const remove = (nodeId: string) => {
      for (const child of this.children(nodeId)) remove(child.id);
      this.nodes.delete(nodeId);
      removed.push(nodeId);
    };
    remove(id);
    this.bookmarksChanged(removed);
  }

  /** The node with everything below it, as the browser's bookmarks API gives it. */
  subTree(id: string): BookmarkNode | undefined {
    const node = this.nodes.get(id);
    if (!node) return undefined;
    const { title, parentId, url } = node;
    if (this.separators.has(id)) return { id, parentId, title, kind: "separator" };
    if (url !== undefined) return { id, parentId, title, kind: "bookmark", url };
    const children = this.children(id).map((child) => this.subTree(child.id)!);
    return { id, parentId, title, kind: "folder", children };
  }

  /** Firefox restarts: listeners are gone and every open tab gets a new id. */
  restart(): void {
    this.bookmarkListeners = [];
    this.tabs.restart();
  }

  private bookmarksChanged(removedIds: string[]): void {
    for (const listener of this.bookmarkListeners) listener(removedIds);
  }
}

class FakeContainers implements ContainerAdapter {
  constructor(private readonly browser: FakeBrowser) {}

  async create(name: string, color: SpaceColor, icon: string): Promise<string> {
    const id = this.browser.newId("firefox-container-");
    this.browser.containers.set(id, { name, color, icon });
    return id;
  }

  async update(id: string, changes: { name?: string; color?: SpaceColor }): Promise<void> {
    const container = this.browser.containers.get(id);
    if (!container) throw new Error(`No container ${id}`);
    Object.assign(container, changes);
  }

  async remove(id: string): Promise<void> {
    if (!this.browser.containers.delete(id)) throw new Error(`No container ${id}`);
  }

  async exists(id: string): Promise<boolean> {
    return this.browser.containers.has(id);
  }
}

class FakeBookmarks implements BookmarkAdapter {
  constructor(private readonly browser: FakeBrowser) {}

  private folder(id: string): FakeNode {
    const node = this.browser.nodes.get(id);
    if (!node || node.url !== undefined) throw new Error(`No folder ${id}`);
    return node;
  }

  async otherBookmarksId(): Promise<string> {
    return OTHER_BOOKMARKS;
  }

  async findFolder(parentId: string, title: string): Promise<string | undefined> {
    return this.browser
      .children(parentId)
      .find((n) => n.url === undefined && n.title === title)?.id;
  }

  async createFolder(parentId: string, title: string): Promise<string> {
    this.folder(parentId);
    return this.browser.add(parentId, title);
  }

  async renameFolder(id: string, title: string): Promise<void> {
    this.folder(id);
    this.browser.rename(id, title);
  }

  async removeFolderTree(id: string): Promise<void> {
    this.folder(id);
    this.browser.removeTree(id);
  }

  async folderExists(id: string): Promise<boolean> {
    const node = this.browser.nodes.get(id);
    return node !== undefined && node.url === undefined;
  }

  async subTree(id: string): Promise<BookmarkNode | undefined> {
    return this.browser.subTree(id);
  }

  async move(id: string, { parentId, index }: { parentId: string; index?: number }): Promise<void> {
    if (!this.browser.nodes.has(id)) throw new Error(`No bookmark ${id}`);
    this.folder(parentId);
    this.browser.move(id, parentId, index);
  }

  onChanged(listener: BookmarkListener): void {
    this.browser.bookmarkListeners.push(listener);
  }
}

class FakeStorage implements StorageAdapter {
  constructor(private readonly browser: FakeBrowser) {}

  async get(key: string): Promise<unknown> {
    // A copy, as storage.local returns: the core never shares objects with it.
    const value = this.browser.storage.get(key);
    return value === undefined ? undefined : structuredClone(value);
  }

  async set(key: string, value: unknown): Promise<void> {
    this.browser.storage.set(key, structuredClone(value));
  }
}

/** A sidebar panel connected to the core: what the core posted to it, in order. */
export interface FakeSidebar {
  posted: unknown[];
  /** The panel closes. */
  disconnect(): void;
}

export class FakeAdapter implements BrowserAdapter {
  private handler: MessageHandler | undefined;
  private connectListener: ((port: SidebarPort) => void) | undefined;
  readonly containers: ContainerAdapter;
  readonly bookmarks: BookmarkAdapter;
  readonly tabs: TabAdapter;
  readonly storage: StorageAdapter;
  readonly tabList: TabListAdapter;

  constructor(readonly browser = new FakeBrowser()) {
    this.containers = new FakeContainers(browser);
    this.bookmarks = new FakeBookmarks(browser);
    this.tabs = new FakeTabAdapter(browser);
    this.storage = new FakeStorage(browser);
    this.tabList = new FakeTabListAdapter(browser.tabList);
  }

  onMessage(handler: MessageHandler): void {
    this.handler = handler;
  }

  onSidebarConnect(listener: (port: SidebarPort) => void): void {
    this.connectListener = listener;
  }

  /** A sidebar panel opens and connects to the core. */
  connectSidebar(): FakeSidebar {
    if (!this.connectListener) throw new Error("The core listens for no sidebar");
    const posted: unknown[] = [];
    const disconnected: (() => void)[] = [];
    let open = true;
    this.connectListener({
      post: (message) => {
        if (!open) throw new Error("The sidebar is closed");
        posted.push(structuredClone(message));
      },
      onDisconnect: (listener) => disconnected.push(listener),
    });
    return {
      posted,
      disconnect: () => {
        open = false;
        for (const listener of disconnected) listener();
      },
    };
  }

  send(message: unknown): ReturnType<MessageHandler> {
    if (!this.handler) throw new Error("The core registered no message handler");
    return this.handler(message);
  }
}
