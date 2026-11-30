// What the sidebar panel shows, as one value the core sends whole (ARC-33).

import type { SpaceColor } from "../adapter";
import type { Pinned } from "../pinned/pinned";
import type { PinnedFolder } from "../pinned/tree";
import type { Spaces } from "../spaces/spaces";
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
}

/** Reads the sidebar's state from the core's parts. */
export async function sidebarState({ spaces, pinned, temporaryTabs }: SidebarSources): Promise<SidebarState> {
  const tree = await pinned.tree();
  const active = spaces.active();
  if (!active || !tree) throw new Error("There is no active Space");
  return {
    spaces: spaces.list().map(({ id, name, color }) => ({ id, name, color })),
    activeSpaceId: active.id,
    pinned: tree,
    collapsed: [],
    temporary: temporaryTabs.list(),
    activeTabs: [],
  };
}
