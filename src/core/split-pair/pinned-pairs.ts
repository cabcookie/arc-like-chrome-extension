// Pinned split pairs in the core (ARC-93, choices 42 to 49): a pair's two
// pages pinned as one folder (pinned-pair.ts), opened side by side in two
// tiled windows, and unpinned with an undo. Each page's tab is bound as a
// pinned tab's is, so it is found again after a restart (ARC-32). Every
// request is refused while the flag "split-pairs" is off.

import type { BrowserAdapter, Tab } from "../adapter";
import type { ExperimentalFlags } from "../experimental/flags";
import type { UnpinnedReport } from "../messages";
import type { BindingAccess, Pinned } from "../pinned/pinned";
import { UNDO_MS } from "../pinned/undo";
import type { Report } from "../sidebar/channel";
import { findBelow, type PinnedEntry, type PinnedFolder } from "../pinned/tree";
import type { Space } from "../spaces/stored";
import type { Spaces } from "../spaces/spaces";
import { pairFolderTitle } from "./pinned-pair";
import { SPLIT_PAIRS_FEATURE, type SplitPairs } from "./split-pairs";
import { halves, type ScreenArea } from "./tiling";

/** The left and right entries of the pinned pair with this id in the Space's folder. */
function pairIn(tree: PinnedFolder, pairId: string): [PinnedEntry, PinnedEntry] {
  const folder = findBelow(tree, pairId);
  const [left, right] = folder?.kind === "folder" && folder.pair ? folder.children : [];
  if (left?.kind !== "entry" || right?.kind !== "entry") {
    throw new Error(`${pairId} is no pinned split pair of the active Space`);
  }
  return [left, right];
}

/** A page's title for the pair's name and its bookmark: the tab's title, else its address. */
const titleOf = (tab: Tab & { url: string }): string => tab.title ?? tab.url;

/** What an unpinned pair needs to be made again: its place, its name, and each page with the tab it was bound to. */
interface PairUndo {
  parentId: string;
  index: number;
  name: string;
  pages: { title: string; url: string; tab?: { id: number; containerId: string } }[];
  /** When the undo ends, in milliseconds since the epoch. */
  until: number;
}

export class PinnedPairs {
  /** The unpins that can still be undone, by the pair's id. Kept in memory only, for 5 seconds (ARC-87). */
  private readonly undos = new Map<string, PairUndo>();

  constructor(
    private readonly adapter: BrowserAdapter,
    private readonly spaces: Spaces,
    private readonly pinned: Pinned,
    private readonly windows: SplitPairs,
    private readonly flags: ExperimentalFlags,
    private readonly report: Report,
  ) {}

  /**
   * Pins the pair whose window shows the tab: a folder "◫ {left} + {right}"
   * at the end of the active Space's folder with a new bookmark of each page
   * the two windows show, and both tabs bound to them without reloading. A
   * tab bound to a pinned tab moves to the pair; the pinned tab stays.
   */
  pin(tabId: number): Promise<{ pairId: string }> {
    const space = this.activeSpace();
    return this.pinned.withBindings(async (access) => {
      const [left, right] = await this.pages(space, tabId);
      const { bookmarks } = this.adapter;
      const pairId = await bookmarks.createFolder(space.folderId, pairFolderTitle(`${titleOf(left)} + ${titleOf(right)}`));
      for (const tab of [left, right]) {
        const entry = { title: titleOf(tab), url: tab.url };
        const id = await bookmarks.create({ parentId: pairId, ...entry });
        await access.bind({ id, ...entry }, tab, { reported: true });
      }
      return { pairId };
    });
  }

  /**
   * Shows a pinned pair's two pages side by side on the screen whose
   * available area is given, the left page on the left half: an open tab's
   * window comes to the front with the tab, a closed page opens in a new
   * window in the Space's container, bound to its entry, and when both tabs
   * sit in one window the right page's tab moves into a new window. The two
   * windows are a split pair from then on. No window bounds are kept.
   */
  open(pairId: string, area: ScreenArea): Promise<void> {
    const space = this.activeSpace();
    return this.pinned.withBindings(async (access) => {
      const [left, right] = pairIn(await access.tree(), pairId);
      const bounds = halves(area);
      const leftWindow = await this.show(left, space, bounds.left, access);
      const rightWindow = await this.show(right, space, bounds.right, access, leftWindow);
      await this.windows.remember({ left: leftWindow, right: rightWindow });
    });
  }

  /**
   * Shows the entry's page in a window at the bounds, and returns the
   * window's id; a tab in the window `beside` moves into a new one.
   */
  private async show(
    entry: PinnedEntry,
    space: Space,
    bounds: ScreenArea,
    access: BindingAccess,
    beside?: number,
  ): Promise<number> {
    const { tabs, splitPairs } = this.adapter;
    const tab = entry.tabId === undefined ? undefined : await tabs.get(entry.tabId);
    if (tab && tab.windowId === beside) return splitPairs.moveToNewWindow(tab.id, bounds);
    if (tab) {
      await tabs.focus(tab);
      // Placing never stops the pair from opening: Wayland lets no window be placed.
      await splitPairs.place(tab.windowId, bounds).catch(() => undefined);
      return tab.windowId;
    }
    const windowId = await splitPairs.openWindow(entry.url, space.containerId, bounds);
    const openedId = await splitPairs.activeTab(windowId);
    const opened = openedId === undefined ? undefined : await tabs.get(openedId);
    if (opened) await access.bind(entry, opened, { reported: false });
    return windowId;
  }

  /**
   * Unpins a pinned pair: deletes its folder and both bookmarks. Both tabs
   * stay open as temporary tabs, and their windows stay a pair. The sidebar
   * hears of it, and can undo it for 5 seconds.
   */
  unpin(pairId: string): Promise<void> {
    const space = this.activeSpace();
    return this.pinned.withBindings(async (access) => {
      const tree = await access.tree();
      const pages = pairIn(tree, pairId);
      const name = (findBelow(tree, pairId) as PinnedFolder).pair!.name;
      const { bookmarks } = this.adapter;
      const parentId = (await bookmarks.subTree(pairId))?.parentId;
      const parent = parentId === undefined ? undefined : await bookmarks.subTree(parentId);
      const index = parent?.children?.findIndex((child) => child.id === pairId) ?? -1;
      if (!parent || index < 0) throw new Error(`The pair ${pairId} is gone`);
      await access.unbind(pages.map((page) => page.id));
      await bookmarks.removeFolderTree(pairId);
      const until = Date.now() + UNDO_MS;
      this.undos.set(pairId, {
        parentId: parent.id,
        index,
        name,
        pages: pages.map(({ title, url, tabId }) =>
          tabId === undefined ? { title, url } : { title, url, tab: { id: tabId, containerId: space.containerId } },
        ),
        until,
      });
      const report: UnpinnedReport = { type: "unpinned", entryId: pairId, title: name, undoUntil: until };
      if (pages[0].tabId !== undefined) report.tabId = pages[0].tabId;
      this.report(report);
    });
  }

  /**
   * Gives a pinned pair a new name: its folder's name after the sign. The two
   * bookmarks keep their titles (choice 45).
   */
  rename(pairId: string, name: string): Promise<void> {
    this.activeSpace();
    const trimmed = name.trim();
    if (trimmed === "") return Promise.reject(new Error("A split pair needs a name"));
    return this.pinned.withBindings(async (access) => {
      pairIn(await access.tree(), pairId);
      await this.adapter.bookmarks.renameFolder(pairId, pairFolderTitle(trimmed));
    });
  }

  /** Whether an unpin of the pair with this id can still be undone. */
  canUndo(pairId: string): boolean {
    const undo = this.undos.get(pairId);
    if (undo && undo.until < Date.now()) this.undos.delete(pairId);
    return this.undos.has(pairId);
  }

  /**
   * Undoes an unpin within 5 seconds: the folder and both bookmarks come back
   * at the same place with the same name, and each page whose tab is still
   * open, and bound to no other entry, is bound again. Returns the new
   * folder's id.
   */
  undoUnpin(pairId: string): Promise<string> {
    return this.pinned.withBindings(async (access) => {
      const undo = this.canUndo(pairId) ? this.undos.get(pairId) : undefined;
      if (!undo) throw new Error(`There is no undo for ${pairId}, or its time is up`);
      this.undos.delete(pairId);
      const { bookmarks, tabs } = this.adapter;
      const folderId = await bookmarks.createFolder(undo.parentId, pairFolderTitle(undo.name));
      await bookmarks.move(folderId, { parentId: undo.parentId, index: undo.index });
      for (const { title, url, tab: bound } of undo.pages) {
        const id = await bookmarks.create({ parentId: folderId, title, url });
        const tab = bound && (await tabs.get(bound.id));
        if (tab && tab.containerId === bound.containerId && !access.isBound(tab.id)) {
          await access.bind({ id, title, url }, tab, { reported: true });
        } else access.created(id);
      }
      return folderId;
    });
  }

  /** The tabs the two windows of the tab's pair show, left first. */
  private async pages(space: Space, tabId: number): Promise<[Tab & { url: string }, Tab & { url: string }]> {
    const { tabs, splitPairs } = this.adapter;
    const tab = await tabs.get(tabId);
    const pair = tab && this.windows.pairOf(tab.windowId);
    if (!pair) throw new Error(`The tab ${tabId} is in no window of a split pair`);
    const shown = await Promise.all(
      [pair.left, pair.right].map(async (windowId) => {
        const id = await splitPairs.activeTab(windowId);
        return id === undefined ? undefined : tabs.get(id);
      }),
    );
    const [left, right] = shown.map((page) => {
      if (page?.url === undefined || page.containerId !== space.containerId) {
        throw new Error("A window of the pair shows no page of the active Space");
      }
      return page as Tab & { url: string };
    });
    return [left!, right!];
  }

  private activeSpace(): Space {
    if (!this.flags.isOn(SPLIT_PAIRS_FEATURE)) throw new Error("Split pairs are off");
    const space = this.spaces.active();
    if (!space) throw new Error("There is no active Space");
    return space;
  }
}
