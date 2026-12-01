// A temporary tab's menu (ARC-73, frame 25 and choice 25 of the mock-up
// approved in ARC-70): Pin tab, the way to pin without a drag. It pins the
// tab at the end of the active Space's pinned tabs; the tree the core sends
// back shows it. On a tab that a window of a split pair shows, Pin split pair
// follows it (ARC-96, choice 42).

import type { PinTabRequest } from "../../core/sidebar/messages";
import type { PinSplitPairRequest } from "../../core/split-pair/pinned-messages";
import type { TemporaryTab } from "../../core/tabs/temporary";
import type { MenuItem } from "./menu-item";

export class TabMenu {
  /** The open menu: where it is, and the temporary tab it acts on. */
  menu: { x: number; y: number; tab: TemporaryTab } | undefined = $state.raw();

  constructor(
    private readonly send: (request: PinTabRequest | PinSplitPairRequest) => void,
    /** Whether a window of a split pair shows the tab. */
    private readonly inPair: (tabId: number) => boolean,
  ) {}

  /** A right-click, the menu key or Shift+F10 on a temporary tab. */
  open(tab: TemporaryTab, x: number, y: number): void {
    this.menu = { x, y, tab };
  }

  close(): void {
    this.menu = undefined;
  }

  items(): MenuItem[] {
    const tab = this.menu?.tab;
    if (!tab) return [];
    const items: MenuItem[] = [{ label: "Pin tab", run: () => this.send({ type: "pinTab", tabId: tab.id }) }];
    if (this.inPair(tab.id)) items.push(pinSplitPair(tab.id, this.send));
    return items;
  }
}

/** Pin split pair, for the tab a window of a pair shows (choice 42). */
export function pinSplitPair(tabId: number, send: (request: PinSplitPairRequest) => void): MenuItem {
  return { label: "Pin split pair", run: () => send({ type: "pinSplitPair", tabId }) };
}
