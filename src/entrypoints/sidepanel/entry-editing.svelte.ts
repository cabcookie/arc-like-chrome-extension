// A pinned tab's name and address while the user edits them (ARC-72, frames
// 19 to 22 and choices 20 to 22 of the mock-up approved in ARC-70): the
// pinned tab's open menu, the pinned tab being named in place, and the Edit
// pinned tab card. This is the panel's passing state only; every change goes
// to the core as an editEntry request, and the tree the core sends back
// shows it.

import type { EditEntryRequest } from "../../core/sidebar/messages";
import type { PinSplitPairRequest } from "../../core/split-pair/pinned-messages";
import type { PinnedEntry } from "../../core/pinned/tree";
import type { MenuItem } from "./menu-item";
import { pinSplitPair } from "./tab-menu.svelte";

export class EntryEditing {
  /** The open menu: where it is, and the pinned tab it acts on. */
  menu: { x: number; y: number; entry: PinnedEntry } | undefined = $state.raw();
  /** The pinned tab being named in place, with its bookmark's name. */
  naming: { id: string; title: string } | undefined = $state.raw();
  /** The pinned tab whose Edit pinned tab card is shown. */
  card: PinnedEntry | undefined = $state.raw();

  constructor(
    private readonly send: (request: EditEntryRequest | PinSplitPairRequest) => void,
    /** Whether a window of a split pair shows the tab (ARC-96). */
    private readonly inPair: (tabId: number) => boolean,
  ) {}

  /** A right-click, the menu key or Shift+F10 on a pinned tab (choice 21). */
  openMenu(entry: PinnedEntry, x: number, y: number): void {
    this.menu = { x, y, entry };
  }

  closeMenu(): void {
    this.menu = undefined;
  }

  /** The open menu's items (frame 20). */
  items(): MenuItem[] {
    const entry = this.menu?.entry;
    if (!entry) return [];
    const items: MenuItem[] = [
      { label: "Rename", hint: "F2", run: () => this.startRename(entry) },
      { label: "Edit pinned tab…", run: () => (this.card = entry) },
    ];
    // Pin split pair follows, on a tab that a window of a pair shows (choice 42).
    if (entry.tabId !== undefined && this.inPair(entry.tabId)) items.push(pinSplitPair(entry.tabId, this.send));
    return items;
  }

  /** A double-click, F2 or Rename: the field shows the bookmark's name, also for a drifted tab. */
  startRename(entry: PinnedEntry): void {
    this.naming = { id: entry.id, title: entry.title };
  }

  /** The old name while this pinned tab is being named. */
  renaming(entryId: string): string | undefined {
    return this.naming?.id === entryId ? this.naming.title : undefined;
  }

  /** Enter in the field: the new name becomes the bookmark's title. */
  name(title: string): void {
    const naming = this.naming;
    this.naming = undefined;
    if (naming && title !== naming.title) this.send({ type: "editEntry", id: naming.id, title });
  }

  cancelNaming(): void {
    this.naming = undefined;
  }

  /** Save in the card: the name, and the address when the user changed it. */
  save(title: string, url: string | undefined): void {
    const entry = this.card;
    this.card = undefined;
    if (!entry) return;
    const newUrl = url !== undefined && url !== entry.url ? url : undefined;
    if (newUrl !== undefined) this.send({ type: "editEntry", id: entry.id, title, url: newUrl });
    else if (title !== entry.title) this.send({ type: "editEntry", id: entry.id, title });
  }

  cancelCard(): void {
    this.card = undefined;
  }
}
