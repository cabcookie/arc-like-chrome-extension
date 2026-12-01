// The pinned tabs by keyboard (ARC-61, frame 17 and choice 19 of the
// mock-up). The tree has one tab stop, the focused row; ↑ and ↓ move the
// focus between the rows on screen, → and ← open and close folders, and ⌥
// with an arrow moves the focused row, with the same move a drop sends. The
// core moves the bookmark, and the tree it sends back shows it; the moved row
// keeps the focus.

import { findBelow, type PinnedFolder } from "../../core/pinned/tree";
import type { SidebarRequest } from "../../core/sidebar/channel";
import { takesNodes } from "./drop";
import { keyboardMove, visibleRows, type MoveKey } from "./keyboard-move";

const MOVE_KEYS: Record<string, MoveKey> = { ArrowUp: "up", ArrowDown: "down", ArrowRight: "into", ArrowLeft: "out" };

/** What a screen reader reads after a move; a new count reads the same words again. */
export interface Announcement {
  words: string;
  count: number;
}

export class TreeKeys {
  /** The row the user last focused; Tab reaches it while it is on screen. */
  private focusedId: string | undefined = $state();
  /** A moved row that takes the focus again once the core's tree shows it. */
  private following: string | undefined;
  announcement: Announcement = $state.raw({ words: "", count: 0 });

  private readonly rows = $derived.by(() => {
    const tree = this.tree();
    return tree ? visibleRows(tree, this.collapsed()) : [];
  });

  /** The one row Tab reaches: the focused row, or the first row on screen. */
  private readonly stop = $derived(this.focusedId !== undefined && this.rows.includes(this.focusedId) ? this.focusedId : this.rows[0]);

  constructor(
    private readonly tree: () => PinnedFolder | undefined,
    private readonly collapsed: () => ReadonlySet<string>,
    private readonly send: (request: SidebarRequest) => void,
    /** Gives the row the focus, and says whether the row is on screen. */
    private readonly focusRow: (id: string) => boolean,
  ) {}

  tabIndex(id: string): 0 | -1 {
    return id === this.stop ? 0 : -1;
  }

  /** A row got the focus, from the keyboard or a click. */
  focused(id: string): void {
    this.focusedId = id;
    if (id !== this.following) this.following = undefined;
  }

  /** The core sent a new tree and the page shows it: the moved row takes the focus again. */
  treeShown(): void {
    if (this.following !== undefined && this.focusRow(this.following)) this.following = undefined;
  }

  /** A key on the row `id`, which has the focus itself, not one of its buttons or its name field. */
  keydown(id: string, event: KeyboardEvent): void {
    if (event.ctrlKey || event.metaKey || event.shiftKey) return;
    const tree = this.tree();
    if (!tree) return;
    if (event.altKey) {
      const key = MOVE_KEYS[event.key];
      if (!key) return;
      // Taken even where the row cannot move, so Alt+← and Alt+→ never become
      // Firefox's Back and Forward while a pinned row has the focus.
      event.preventDefault();
      this.move(tree, id, key);
      return;
    }
    switch (event.key) {
      case "ArrowDown":
      case "ArrowUp": {
        event.preventDefault();
        const at = this.rows.indexOf(id);
        const next = this.rows[at + (event.key === "ArrowDown" ? 1 : -1)];
        if (at >= 0 && next !== undefined) this.focusRow(next);
        return;
      }
      case "ArrowRight":
      case "ArrowLeft": {
        const open = event.key === "ArrowRight";
        if (!takesNodes(findBelow(tree, id)) || this.collapsed().has(id) !== open) return;
        event.preventDefault();
        this.send({ type: "setFolderOpen", folderId: id, open });
        return;
      }
    }
  }

  private move(tree: PinnedFolder, id: string, key: MoveKey): void {
    const result = keyboardMove(tree, this.collapsed(), id, key);
    if (!result) return;
    this.following = id;
    this.send({ type: "movePinned", ...result.move });
    if (result.open !== undefined) this.send({ type: "setFolderOpen", folderId: result.open, open: true });
    this.announcement = { words: result.words, count: this.announcement.count + 1 };
  }

}
