// The core's side of the command bar (requirement 10): it searches the active
// Space and opens what the user picked, as the requirement says: an open tab
// is focused, in its own window if that is another, not opened twice; a
// pinned entry opens as its bound tab; a visited page or typed text opens in a
// new temporary tab in the Space, next to the current tab, and text that
// names no address is searched with the browser's default engine, as the
// sidebar's address field does (ARC-50). On the extension's new tab page
// (ARC-95, choice 29), a visited page or typed text opens in that page's own
// tab, and a pinned tab or an open tab closes it once focused.

import type { SearchAdapter } from "../adapter";
import type { TabListAdapter } from "../tabs/adapter";
import type { Favicons } from "../pinned/favicons";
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
  favicons: Favicons;
  search: SearchAdapter;
  tabList: TabListAdapter;
}

const WEB = /^https?:\/\//i;

/** A page the bar opens goes next to the tab the user is looking at (choice 33). */
const BESIDE = { nextToCurrent: true };

/**
 * Every pinned entry below the folder, at any depth, with the favicon the
 * sidebar shows for it (ARC-68): its bound tab's, or the one the core kept.
 */
function entriesOf(folder: PinnedFolder | undefined, parts: CommandBarParts): SearchSources["entries"] {
  const entries: SearchSources["entries"] = [];
  const walk = (node: PinnedFolder) => {
    for (const child of node.children) {
      if (child.kind === "folder") walk(child);
      else {
        const favIconUrl =
          child.tabId === undefined ? parts.favicons.get(child.id) : parts.temporaryTabs.favicon(child.tabId);
        entries.push(favIconUrl === undefined ? child : { ...child, favIconUrl });
      }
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
    entries: entriesOf(await parts.pinned.tree(), parts),
    tabs: parts.temporaryTabs.list(),
    pages: parts.visited.list(space.id),
  };
  return searchSpace(query, sources, limit);
}

/**
 * Opens what the command bar picked; blank text opens nothing. `newTab` is the
 * tab of the new tab page the bar is on, if it is on one.
 */
export async function openSearchTarget(parts: CommandBarParts, target: SearchTarget, newTab?: number): Promise<void> {
  /** Opens the address in the new tab page's tab, or in a new temporary tab beside the current one. */
  const openPage = async (url: string): Promise<void> => {
    if (newTab === undefined) await parts.temporaryTabs.open(url, BESIDE);
    else await parts.tabList.navigate(newTab, url);
  };
  /** Closes the new tab page's tab, once the tab the result opened is focused. */
  const leaveNewTab = async (focused?: number): Promise<void> => {
    if (newTab !== undefined && newTab !== focused) await parts.tabList.remove(newTab);
  };
  switch (target.kind) {
    case "tab":
      await parts.temporaryTabs.show(target.tabId);
      return leaveNewTab(target.tabId);
    case "entry":
      await parts.pinned.open(target.entryId);
      return leaveNewTab();
    case "page":
      if (!WEB.test(target.url)) throw new Error("Only an http or https page opens from the command bar");
      return openPage(target.url);
    case "text": {
      const where = addressTarget(target.text);
      if (!where) return;
      if ("url" in where) return openPage(where.url);
      const tabId = newTab ?? (await parts.temporaryTabs.open(undefined, BESIDE)).id;
      return parts.search.query(tabId, where.search);
    }
  }
}
