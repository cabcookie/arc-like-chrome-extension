import type { PinnedEntry, PinnedFolder } from "../../src/core/pinned/tree";
import type { SidebarState } from "../../src/core/sidebar/state";
import { spaceInUse } from "./states";

// Frames 34 to 39 of docs/design/sidebar.html (ARC-96): pinned split pairs as
// the core sends them while the flag "split-pairs" is on.

const page = (id: string, title: string, url: string, tab?: { tabId: number; favIconUrl?: string }): PinnedEntry =>
  tab ? { kind: "entry", id, title, url, open: true, drifted: false, ...tab } : { kind: "entry", id, title, url, open: false, drifted: false };

/** A pair's folder with its two pages, left then right. */
export function pair(id: string, name: string, left: PinnedEntry, right: PinnedEntry): PinnedFolder {
  return { kind: "folder", id, title: `◫ ${name}`, pair: { name }, children: [left, right] };
}

/** The open pair "Docs + Mail": both pages open in the windows 1 and 3. */
export const openPair = () =>
  pair(
    "pair-open",
    "Docs + Mail",
    page("pair-docs", "Docs", "https://docs.example/", { tabId: 41, favIconUrl: "data:image/png;base64,RE9DUw==" }),
    page("pair-mail", "Mail", "https://mail.example/", { tabId: 42, favIconUrl: "data:image/png;base64,TUFJTA==" }),
  );

/** The pair "Specs + Tracker", just pinned and closed. */
export const closedPair = () =>
  pair(
    "pair-closed",
    "Specs + Tracker",
    page("pair-specs", "Specs", "https://specs.example/"),
    page("pair-tracker", "Tracker", "https://tracker.example/"),
  );

/** Frame 35: the open pair with its right page moved away. */
export const driftedPair = () => {
  const shown = openPair();
  const [left, right] = shown.children as [PinnedEntry, PinnedEntry];
  return { ...shown, children: [left, { ...right, drifted: true, current: { title: "Inbox (3)", url: "https://mail.example/inbox" } }] };
};

/**
 * Frame 34: frame 1's Space with an open pair after "Mail" and a closed pair
 * at the end; the sidebar's window 1 shows the pair's left page, and the
 * windows 1 and 3 are a split pair.
 */
export function spaceWithPairs(open: PinnedFolder = openPair()): SidebarState {
  const state = spaceInUse();
  const [mail, ...rest] = state.pinned.children;
  return {
    ...state,
    pinned: { ...state.pinned, children: [mail!, open, ...rest, closedPair()] },
    activeTabs: [
      { windowId: 1, tabId: 41, url: "https://docs.example/" },
      { windowId: 2, tabId: 22, url: "https://notes.example/" },
      { windowId: 3, tabId: 42, url: "https://mail.example/" },
    ],
    pairWindows: [1, 3],
  };
}
