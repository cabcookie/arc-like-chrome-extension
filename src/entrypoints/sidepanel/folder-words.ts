// The words of the delete folder confirmation (ARC-48, frame 3 of the mock-up
// approved in ARC-24; the "Every word" table in docs/design/sidebar.md).

import type { PinnedFolder } from "../../core/pinned/tree";

/** How many pinned entries a folder holds, counting its folders, and whether one is open. */
export function pinnedIn(folder: PinnedFolder): { count: number; open: boolean } {
  let count = 0;
  let open = false;
  for (const node of folder.children) {
    if (node.kind === "folder") {
      const inside = pinnedIn(node);
      count += inside.count;
      open ||= inside.open;
    } else {
      count++;
      open ||= node.open;
    }
  }
  return { count, open };
}

/** The confirmation's heading and lines for a folder that holds pinned entries. */
export function deleteFolderWords(folder: PinnedFolder): { heading: string; lines: string[] } {
  const { count, open } = pinnedIn(folder);
  const tabs = count === 1 ? "1 pinned tab" : `${count} pinned tabs`;
  const lines = [`The folder holds ${tabs}. They are deleted with it.`];
  if (open) lines.push("Their open tabs stay open, as temporary tabs.");
  return { heading: `Delete “${folder.title}”?`, lines };
}
