// What the sidebar panel shows, as one value the core sends whole (ARC-33).

import type { SpaceColor } from "../adapter";
import type { Pinned } from "../pinned/pinned";
import type { PinnedFolder, PinnedNode } from "../pinned/tree";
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
}

export interface SidebarSources {
  spaces: Spaces;
  pinned: Pinned;
  temporaryTabs: TemporaryTabs;
  folders: FolderState;
}

/** Reads the sidebar's state from the core's parts. */
export async function sidebarState({ spaces, pinned, temporaryTabs, folders }: SidebarSources): Promise<SidebarState> {
  const tree = await pinned.tree();
  const active = spaces.active();
  if (!active || !tree) throw new Error("There is no active Space");
  return {
    spaces: spaces.list().map(({ id, name, color }) => ({ id, name, color })),
    activeSpaceId: active.id,
    pinned: withFavicons(tree, (tabId) => temporaryTabs.favicon(tabId)),
    collapsed: folders.list(),
    temporary: temporaryTabs.list(),
    activeTabs: temporaryTabs.activeTabs(),
  };
}

/** The tree with each open entry's favicon, read from its bound tab. */
function withFavicons(folder: PinnedFolder, favicon: (tabId: number) => string | undefined): PinnedFolder {
  const children = folder.children.map((node): PinnedNode => {
    if (node.kind === "folder") return withFavicons(node, favicon);
    const favIconUrl = node.tabId === undefined ? undefined : favicon(node.tabId);
    return favIconUrl === undefined ? node : { ...node, favIconUrl };
  });
  return { ...folder, children };
}
