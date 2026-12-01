// The part of the browser adapter that split pairs need (ARC-85): a script in
// every page that reports Option+clicks on links, and windows the extension
// opens and places (docs/spikes/split-pair.md).

import type { ScreenArea } from "./tiling";

/** An Option+click on a web link, as the script in the page reports it. */
export interface LinkClick {
  /** The link's URL, http or https. */
  url: string;
  /** The available area of the screen the page is on, from the page's `screen`. */
  area: ScreenArea;
  /** The tab whose page was clicked, and whether it is in a private window. */
  tab: { id: number; windowId: number; containerId: string; private: boolean };
}

export interface SplitPairAdapter {
  /**
   * Runs the script that catches Option+clicks in every page that loads from
   * now on, or stops running it. While it does not run, an Option+click is
   * Firefox's own.
   */
  watchClicks(on: boolean): Promise<void>;
  /** Registers a listener for every Option+click the script reports. */
  onLinkClick(listener: (click: LinkClick) => Promise<void> | void): void;
  /** Opens the URL in a new window, in the container, at the bounds, and returns the window's id. */
  openWindow(url: string, containerId: string, bounds: ScreenArea): Promise<number>;
  /** Opens the URL in a new active tab of the window, in the container. */
  openTab(windowId: number, url: string, containerId: string): Promise<void>;
  /**
   * Gives the window the bounds, out of a maximized or full-screen state
   * first. Where the browser cannot place windows (Linux on Wayland) the
   * window stays where it is.
   */
  place(windowId: number, bounds: ScreenArea): Promise<void>;
  /** The id of the tab the window shows, or undefined when the window is gone. */
  activeTab(windowId: number): Promise<number | undefined>;
  /**
   * Moves the tab, without reloading it, into a new window at the bounds, and
   * returns the window's id. Where the browser cannot place windows, the new
   * window opens where the browser puts it.
   */
  moveToNewWindow(tabId: number, bounds: ScreenArea): Promise<number>;
  /** Registers a listener for every window that closes. */
  onWindowRemoved(listener: (windowId: number) => void): void;
  /** Whether a window with the id is open. */
  windowExists(windowId: number): Promise<boolean>;
}
