// The active Space's folder as the sidebar shows it: folders and pinned
// entries, in the folder's order (GENESIS.md, requirement 1).

/** A bookmark in the Space's folder. */
export interface PinnedEntry {
  kind: "entry";
  id: string;
  title: string;
  url: string;
  /** Whether the entry has a bound tab; a closed entry has none. */
  open: boolean;
}

export interface PinnedFolder {
  kind: "folder";
  id: string;
  title: string;
  children: PinnedNode[];
}

export type PinnedNode = PinnedEntry | PinnedFolder;
