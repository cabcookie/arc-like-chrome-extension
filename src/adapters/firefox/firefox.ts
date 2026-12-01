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

export interface BookmarkTreeNode {
  id: string;
  parentId?: string;
  title: string;
  url?: string;
  type?: "bookmark" | "folder" | "separator";
  /** When the node was first added, in milliseconds since the epoch. */
  dateAdded?: number;
  children?: BookmarkTreeNode[];
}

export interface FirefoxTab {
  id?: number;
  windowId?: number;
  cookieStoreId?: string;
  url?: string;
  title?: string;
  incognito?: boolean;
  active?: boolean;
  /** Whether an extension hid the tab (tabHide). */
  hidden?: boolean;
  /** When the tab was last active, in milliseconds since the epoch. */
  lastAccessed?: number;
  /** Whether the tab plays sound. */
  audible?: boolean;
  /** Whether the tab is pinned with Firefox's own pinning. */
  pinned?: boolean;
}

export interface FirefoxWindow {
  focused: boolean;
  incognito: boolean;
  tabs?: FirefoxTab[];
}

export interface WindowBounds {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface StorageArea {
  get(key: string): Promise<Record<string, unknown>>;
  set(items: Record<string, unknown>): Promise<void>;
  remove(key: string): Promise<void>;
}

interface Event<Listener, Filter = never> {
  addListener(listener: Listener, filter?: Filter): void;
}

export interface RuntimePort {
  name: string;
  postMessage(message: unknown): void;
  onMessage: Event<(message: unknown) => void>;
  onDisconnect: Event<() => void>;
}

export interface Firefox {
  runtime: {
    onMessage: {
      addListener(listener: (message: unknown, sender: { tab?: FirefoxTab }) => Promise<unknown> | undefined): void;
    };
    onConnect: Event<(port: RuntimePort) => void>;
    connect(details: { name: string }): RuntimePort;
    sendMessage(message: unknown): Promise<unknown>;
    /** The full URL of a file in the extension, from its path in the build. */
    getURL(path: string): string;
    onInstalled: Event<(details: { reason: "install" | "update" | "browser_update" | "shared_module_update" }) => void>;
    onStartup: Event<() => void>;
    getPlatformInfo(): Promise<{ os: string }>;
    /** The extension's manifest: its version, and each command's suggested keys by platform. */
    getManifest(): { version: string; commands?: Record<string, { suggested_key?: Record<string, string> }> };
  };
  extension: {
    /** In a content script: whether its page is in a private window. */
    inIncognitoContext: boolean;
  };
  commands: {
    onCommand: Event<(name: string) => void>;
    /** Every command with the key the user set; the shortcut is empty when the user removed it. */
    getAll(): Promise<{ name?: string; shortcut?: string }[]>;
    /** Sets a command's key; the empty shortcut removes it. */
    update(details: { name: string; shortcut: string }): Promise<void>;
    onChanged: Event<(change: { name: string; newShortcut: string; oldShortcut: string }) => void>;
  };
  action: {
    /** Opens the toolbar button's popup in the focused window. */
    openPopup(): Promise<void>;
    setTitle(details: { title: string }): Promise<void>;
  };
  scripting: {
    /**
     * Runs a function, or a script from the build, in a tab's top page, in the
     * extension's isolated world, and resolves with what it returned, once a
     * promise it returned settled; needs a host permission for the page.
     */
    executeScript<Args extends unknown[]>(
      details:
        | { target: { tabId: number }; func: (...args: Args) => void; args?: Args }
        | { target: { tabId: number }; files: string[] },
    ): Promise<{ result?: unknown }[]>;
    /** Runs scripts from the build in every page that loads and matches, until they are unregistered. */
    registerContentScripts(
      scripts: { id: string; js: string[]; matches: string[]; runAt: "document_start"; persistAcrossSessions: boolean }[],
    ): Promise<void>;
    unregisterContentScripts(filter: { ids: string[] }): Promise<void>;
    getRegisteredContentScripts(filter: { ids: string[] }): Promise<{ id: string }[]>;
  };
  search: {
    /** Searches with the default engine; without a disposition, in the tab given. */
    query(details: { text: string; tabId?: number }): Promise<void>;
    /** The installed engines, the default one marked. */
    get(): Promise<{ name: string; isDefault: boolean }[]>;
  };
  contextualIdentities: {
    create(details: { name: string; color: SpaceColor; icon: string }): Promise<ContextualIdentity>;
    update(cookieStoreId: string, details: { name?: string; color?: SpaceColor }): Promise<ContextualIdentity>;
    remove(cookieStoreId: string): Promise<ContextualIdentity>;
    get(cookieStoreId: string): Promise<ContextualIdentity>;
  };
  bookmarks: {
    getChildren(id: string): Promise<BookmarkTreeNode[]>;
    create(
      details: { parentId: string; title: string; type: "folder" } | { parentId: string; index?: number; title: string; url: string },
    ): Promise<BookmarkTreeNode>;
    update(id: string, changes: { title: string }): Promise<BookmarkTreeNode>;
    removeTree(id: string): Promise<void>;
    get(id: string): Promise<BookmarkTreeNode[]>;
    getSubTree(id: string): Promise<BookmarkTreeNode[]>;
    getTree(): Promise<BookmarkTreeNode[]>;
    remove(id: string): Promise<void>;
    move(id: string, destination: { parentId: string; index?: number }): Promise<BookmarkTreeNode>;
    onCreated: Event<(id: string, node: BookmarkTreeNode) => void>;
    onChanged: Event<(id: string, changes: { title?: string; url?: string }) => void>;
    onMoved: Event<(id: string, moveInfo: { parentId: string; index: number }) => void>;
    onRemoved: Event<(id: string, removeInfo: { parentId: string; index: number; node: BookmarkTreeNode }) => void>;
  };
  tabs: {
    create(details: { url: string; cookieStoreId?: string; active: boolean; windowId?: number }): Promise<FirefoxTab>;
    update(tabId: number, changes: { active: boolean } | { url: string }): Promise<FirefoxTab>;
    get(tabId: number): Promise<FirefoxTab>;
    /** The tab an extension page runs in; undefined in a popup or the sidebar. */
    getCurrent(): Promise<FirefoxTab | undefined>;
    /** Sends a message to the extension's scripts in the tab's pages. */
    sendMessage(tabId: number, message: unknown): Promise<unknown>;
    /** Hides the tabs and resolves with the ids it hid; needs tabHide. */
    hide(tabIds: number[]): Promise<number[]>;
    show(tabIds: number[]): Promise<void>;
    query(filter: { active?: boolean; lastFocusedWindow?: boolean; windowId?: number }): Promise<FirefoxTab[]>;
    onRemoved: Event<(tabId: number, removeInfo: { windowId: number; isWindowClosing: boolean }) => void>;
    onUpdated: Event<
      (tabId: number, changeInfo: { url?: string; title?: string }, tab: FirefoxTab) => void,
      { properties: ("url" | "title")[] }
    >;
  };
  windows: {
    /** Opens a window on a new tab of the URL, or, with `tabId`, on that tab, moved without a reload. */
    create(
      details: ({ url: string; cookieStoreId: string } | { tabId: number }) & Partial<WindowBounds>,
    ): Promise<{ id?: number }>;
    update(windowId: number, changes: { focused: boolean } | { state: "normal" } | WindowBounds): Promise<unknown>;
    onRemoved: Event<(windowId: number) => void>;
    getCurrent(): Promise<{ id?: number }>;
    /** Rejects when no window has the id. */
    get(windowId: number): Promise<{ id?: number }>;
    getLastFocused(details: { populate: boolean }): Promise<FirefoxWindow>;
  };
  storage: {
    /** Fires for every change of a stored value, with the area's name. */
    onChanged: Event<(changes: Record<string, { newValue?: unknown }>, area: string) => void>;
    local: StorageArea;
    session: StorageArea;
  };
}

export const firefox = browser as unknown as Firefox;

/** Whether a node is a folder; Firefox gives a `type`, other browsers only a missing URL. */
export const isFolder = (node: BookmarkTreeNode): boolean =>
  node.type !== undefined ? node.type === "folder" : node.url === undefined;
