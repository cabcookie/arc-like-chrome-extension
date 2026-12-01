// What the sidebar panel shows, as one value the core sends whole (ARC-33).

import type { SpaceColor } from "../adapter";
import type { Favicons } from "../pinned/favicons";
import type { Pinned } from "../pinned/pinned";
import type { PinnedEntry, PinnedFolder, PinnedNode } from "../pinned/tree";
import { shownFolderTitle } from "../split-pair/pinned-pair";
import type { Spaces } from "../spaces/spaces";
import type { FolderState } from "./folders";
import type { TemporaryTab, TemporaryTabs } from "../tabs/temporary";

/** A Space as its icon at the bottom of the sidebar shows it. */
export interface SidebarSpace {
  id: string;
  name: string;
  color: SpaceColor;
}

export interface SidebarState {
  /** The Spaces in their order. */
  spaces: SidebarSpace[];
  activeSpaceId: string;
  /** The active Space's folder as a tree. */
  pinned: PinnedFolder;
  /** The ids of the folders the user collapsed; every other folder is expanded. */
  collapsed: string[];
  /** The active Space's temporary tabs, newest first. */
  temporary: TemporaryTab[];
  /** The tab each window shows, with its address. */
  activeTabs: { windowId: number; tabId: number; url: string }[];
  /** The windows of every split pair, while the flag "split-pairs" is on (ARC-96); else none. */
  pairWindows: number[];
}

export interface SidebarSources {
  spaces: Spaces;
  pinned: Pinned;
  temporaryTabs: TemporaryTabs;
  folders: FolderState;
  favicons: Favicons;
  /** Whether the sidebar is told which folders are pinned split pairs: the flag "split-pairs" (ARC-93). */
  pairsShown: () => boolean;
  /** The windows of every split pair (ARC-96). */
  pairWindows: () => number[];
}

/** Reads the sidebar's state from the core's parts. */
export async function sidebarState({ spaces, pinned, temporaryTabs, folders, favicons, pairsShown, pairWindows }: SidebarSources): Promise<SidebarState> {
  const tree = await pinned.tree();
  const active = spaces.active();
  if (!active || !tree) throw new Error("There is no active Space");
  return {
    spaces: spaces.list().map(({ id, name, color }) => ({ id, name, color })),
    activeSpaceId: active.id,
    pinned: withFavicons(
      tree,
      (entry) => (entry.tabId === undefined ? favicons.get(entry.id) : temporaryTabs.favicon(entry.tabId)),
      pairsShown(),
    ),
    collapsed: folders.list(),
    temporary: temporaryTabs.list(),
    activeTabs: temporaryTabs.activeTabs(),
    pairWindows: pairsShown() ? pairWindows() : [],
  };
}

/**
 * The tree with each entry's favicon: an open entry's is its bound tab's, a
 * closed entry's the one its tab last showed, when the core kept it (ARC-68).
 * Without `pairs`, a pair's folder is an ordinary folder (ARC-93); with it, a
 * folder whose name has the pair's sign but which is no pair shows its name
 * without the sign (ARC-102).
 */
function withFavicons(
  folder: PinnedFolder,
  favicon: (entry: PinnedEntry) => string | undefined,
  pairs: boolean,
): PinnedFolder {
  const children = folder.children.map((node): PinnedNode => {
    if (node.kind === "folder") {
      const shown = withFavicons(node, favicon, pairs);
      return pairs && !shown.pair ? { ...shown, title: shownFolderTitle(shown.title) } : shown;
    }
    const favIconUrl = favicon(node);
    return favIconUrl === undefined ? node : { ...node, favIconUrl };
  });
  const shown: PinnedFolder = { ...folder, children };
  if (!pairs) delete shown.pair;
  return shown;
}
