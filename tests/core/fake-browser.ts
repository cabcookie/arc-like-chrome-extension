import type {
  BookmarkAdapter,
  BrowserAdapter,
  ContainerAdapter,
  MessageHandler,
  SpaceColor,
  StorageAdapter,
} from "../../src/core/adapter";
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

  /** Adds a node as the user would, outside the extension. */
  add(parentId: string, title: string, url?: string): string {
    const id = this.newId("bm");
    this.nodes.set(id, { id, parentId, title, url });
    return id;
  }

  children(parentId: string): FakeNode[] {
    return [...this.nodes.values()].filter((n) => n.parentId === parentId);
  }

  /** Removes a node and everything below it, as the user would. */
  removeTree(id: string): void {
    for (const child of this.children(id)) this.removeTree(child.id);
    this.nodes.delete(id);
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
    this.folder(id).title = title;
  }

  async removeFolderTree(id: string): Promise<void> {
    this.folder(id);
    this.browser.removeTree(id);
  }

  async folderExists(id: string): Promise<boolean> {
    const node = this.browser.nodes.get(id);
    return node !== undefined && node.url === undefined;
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

export class FakeAdapter implements BrowserAdapter {
  private handler: MessageHandler | undefined;
  readonly containers: ContainerAdapter;
  readonly bookmarks: BookmarkAdapter;
  readonly storage: StorageAdapter;
  readonly tabList: TabListAdapter;

  constructor(readonly browser = new FakeBrowser()) {
    this.containers = new FakeContainers(browser);
    this.bookmarks = new FakeBookmarks(browser);
    this.storage = new FakeStorage(browser);
    this.tabList = new FakeTabListAdapter(browser.tabList);
  }

  onMessage(handler: MessageHandler): void {
    this.handler = handler;
  }

  send(message: unknown): ReturnType<MessageHandler> {
    if (!this.handler) throw new Error("The core registered no message handler");
    return this.handler(message);
  }
}
