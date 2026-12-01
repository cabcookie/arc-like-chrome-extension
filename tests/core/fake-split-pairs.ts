import type { LinkClick, SplitPairAdapter } from "../../src/core/split-pair/adapter";
import type { Placement, ScreenArea } from "../../src/core/split-pair/tiling";

/**
 * The browser's side of split pairs (ARC-85), as the fake browser plays it:
 * the script that watches for Option+clicks, the windows the extension opens
 * and places, and the windows that close.
 */
export class FakeSplitPairs implements SplitPairAdapter {
  /** Whether the script that watches for Option+clicks runs in new pages. */
  watching = false;
  /** Every window the extension opened, oldest first, with ids from 100 on. */
  windows: { id: number; url: string; containerId: string; bounds: ScreenArea }[] = [];
  /** Every tab the extension opened in a window it did not just create, oldest first. */
  tabs: { windowId: number; url: string; containerId: string }[] = [];
  /** Every placement the extension asked for, oldest first. */
  placed: Placement[] = [];
  /** Whether the browser refuses to place windows, as Firefox on Wayland may. */
  placeRefuses = false;
  private nextWindowId = 100;
  private readonly clickListeners: ((click: LinkClick) => Promise<void> | void)[] = [];
  private readonly removedListeners: ((windowId: number) => void)[] = [];

  async watchClicks(on: boolean): Promise<void> {
    this.watching = on;
  }

  onLinkClick(listener: (click: LinkClick) => Promise<void> | void): void {
    this.clickListeners.push(listener);
  }

  async openWindow(url: string, containerId: string, bounds: ScreenArea): Promise<number> {
    const id = this.nextWindowId++;
    this.windows.push({ id, url, containerId, bounds });
    return id;
  }

  async openTab(windowId: number, url: string, containerId: string): Promise<void> {
    this.tabs.push({ windowId, url, containerId });
  }

  async place(windowId: number, bounds: ScreenArea): Promise<void> {
    if (this.placeRefuses) throw new Error("Wayland: the compositor places windows");
    this.placed.push({ windowId, bounds });
  }

  onWindowRemoved(listener: (windowId: number) => void): void {
    this.removedListeners.push(listener);
  }

  /** The content script reports an Option+click on a link; resolves once the core handled it. */
  async click(click: LinkClick): Promise<void> {
    await Promise.all(this.clickListeners.map((listener) => listener(click)));
  }

  /** The user closes a window. */
  closeWindow(windowId: number): void {
    for (const listener of this.removedListeners) listener(windowId);
  }
}
