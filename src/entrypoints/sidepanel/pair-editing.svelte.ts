// A pinned split pair while the user edits it (ARC-96, frames 37 to 39 and
// choices 45 and 46 of the mock-up approved in ARC-88): its open menu, its
// name in place, and the Edit split pair card. This is the panel's passing
// state only; every change goes to the core, and the tree the core sends back
// shows it. The pair's name is the one the core sends, never with its sign.

import type { PinnedEntry, PinnedFolder } from "../../core/pinned/tree";
import type { SidebarRequest } from "../../core/sidebar/channel";
import type { MenuItem } from "./menu-item";

/** A pinned split pair as the row shows it: its id, its name, and its two pages. */
export interface ShownPair {
  id: string;
  name: string;
  left: PinnedEntry;
  right: PinnedEntry;
}

/** The pair a folder of the tree holds, or undefined when it is none. */
export function shownPair(folder: PinnedFolder): ShownPair | undefined {
  const [left, right] = folder.children;
  if (!folder.pair || left?.kind !== "entry" || right?.kind !== "entry") return undefined;
  return { id: folder.id, name: folder.pair.name, left, right };
}

export class PairEditing {
  /** The open menu: where it is, and the pair it acts on. */
  menu: { x: number; y: number; pair: ShownPair } | undefined = $state.raw();
  /** The pair being named in place, with its name. */
  naming: { id: string; name: string } | undefined = $state.raw();
  /** The pair whose Edit split pair card is shown. */
  card: ShownPair | undefined = $state.raw();

  constructor(private readonly send: (request: SidebarRequest) => void) {}

  /** A right-click, the menu key or Shift+F10 on a pair's row. */
  openMenu(pair: ShownPair, x: number, y: number): void {
    this.menu = { x, y, pair };
  }

  closeMenu(): void {
    this.menu = undefined;
  }

  /** The open menu's items (frame 37). */
  items(): MenuItem[] {
    const pair = this.menu?.pair;
    if (!pair) return [];
    return [
      { label: "Rename", hint: "F2", run: () => this.startRename(pair) },
      { label: "Edit split pair…", run: () => (this.card = pair) },
      "line",
      { label: "Unpin split pair", destructive: true, run: () => this.send({ type: "unpinSplitPair", pairId: pair.id }) },
    ];
  }

  /** A double-click, F2 or Rename. */
  startRename(pair: ShownPair): void {
    this.naming = { id: pair.id, name: pair.name };
  }

  /** The old name while this pair is being named. */
  renaming(pairId: string): string | undefined {
    return this.naming?.id === pairId ? this.naming.name : undefined;
  }

  /** Enter in the field: the new name becomes the pair's. */
  name(name: string): void {
    const naming = this.naming;
    this.naming = undefined;
    if (naming && name !== naming.name) this.send({ type: "renameSplitPair", pairId: naming.id, name });
  }

  cancelNaming(): void {
    this.naming = undefined;
  }

  /**
   * Save in the card: the name when the user changed it, and each address
   * the user changed, on that page's bookmark, which keeps its title.
   */
  save(name: string, urls: (string | undefined)[]): void {
    const pair = this.card;
    this.card = undefined;
    if (!pair) return;
    if (name !== pair.name) this.send({ type: "renameSplitPair", pairId: pair.id, name });
    [pair.left, pair.right].forEach((page, i) => {
      const url = urls[i];
      if (url !== undefined && url !== page.url) this.send({ type: "editEntry", id: page.id, title: page.title, url });
    });
  }

  cancelCard(): void {
    this.card = undefined;
  }
}
