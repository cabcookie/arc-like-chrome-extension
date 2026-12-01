// The core's side of the command bar (requirement 10): it searches the active
// Space and opens what the user picked, as the requirement says: an open tab
// is focused, in its own window if that is another, not opened twice; a
// pinned entry opens as its bound tab; a visited page or typed text opens in a
// new temporary tab in the Space, next to the current tab, and text that
// names no address is searched with the browser's default engine, as the
// sidebar's address field does (ARC-50).

import type { SearchAdapter } from "../adapter";
import type { Pinned } from "../pinned/pinned";
import type { PinnedFolder } from "../pinned/tree";
import { addressTarget } from "../sidebar/address";
import type { Spaces } from "../spaces/spaces";
import type { TemporaryTabs } from "../tabs/temporary";
import type { SearchTarget } from "./messages";
import { searchSpace, type SearchResult, type SearchSources } from "./search";
import type { VisitedPages } from "./visited";

export interface CommandBarParts {
  spaces: Spaces;
  pinned: Pinned;
  temporaryTabs: TemporaryTabs;
  visited: VisitedPages;
  search: SearchAdapter;
}

const WEB = /^https?:\/\//i;

/** A page the bar opens goes next to the tab the user is looking at (choice 33). */
const BESIDE = { nextToCurrent: true };

/** Every pinned entry below the folder, at any depth. */
function entriesOf(folder: PinnedFolder | undefined): SearchSources["entries"] {
  const entries: SearchSources["entries"] = [];
  const walk = (node: PinnedFolder) => {
    for (const child of node.children) {
      if (child.kind === "folder") walk(child);
      else entries.push(child);
    }
  };
  if (folder) walk(folder);
  return entries;
}

/** The active Space's best matches for the query. */
export async function searchActiveSpace(
  parts: CommandBarParts,
  query: string,
  limit?: number,
): Promise<SearchResult[]> {
  const space = parts.spaces.active();
  if (!space) return [];
  const sources: SearchSources = {
    entries: entriesOf(await parts.pinned.tree()),
    tabs: parts.temporaryTabs.list(),
    pages: parts.visited.list(space.id),
  };
  return searchSpace(query, sources, limit);
}

/** Opens what the command bar picked; blank text opens nothing. */
export async function openSearchTarget(parts: CommandBarParts, target: SearchTarget): Promise<void> {
  switch (target.kind) {
    case "tab":
      return parts.temporaryTabs.show(target.tabId);
    case "entry":
      return parts.pinned.open(target.entryId);
    case "page":
      if (!WEB.test(target.url)) throw new Error("Only an http or https page opens from the command bar");
      await parts.temporaryTabs.open(target.url, BESIDE);
      return;
    case "text": {
      const where = addressTarget(target.text);
      if (!where) return;
      if ("url" in where) {
        await parts.temporaryTabs.open(where.url, BESIDE);
        return;
      }
      const tab = await parts.temporaryTabs.open(undefined, BESIDE);
      return parts.search.query(tab.id, where.search);
    }
  }
}
