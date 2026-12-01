// Split pairs through Firefox's scripting and windows APIs (ARC-85;
// docs/spikes/split-pair.md). The click watch is a content script the
// adapter registers at run time, with `scripting` and the host permission
// `<all_urls>` the manifest already has; the second window opens in the
// Space's container with `cookies`.

import type { LinkClick, SplitPairAdapter } from "../../core/split-pair/adapter";
import { isSplitLinkMessage } from "../../core/split-pair/messages";
import type { ScreenArea } from "../../core/split-pair/tiling";
import { firefox } from "./firefox";

const SCRIPT_ID = "split-click";
const SCRIPT_FILE = "content-scripts/split-click.js";

/** How long a window change may take before the adapter goes on without it. */
const WINDOW_CHANGE_MS = 1000;

/**
 * Waits for a window change, but no longer than WINDOW_CHANGE_MS and never
 * with an error: without a window manager, or on Wayland, Firefox may answer
 * late, never, or with a refusal (docs/spikes/split-pair.md).
 */
const settled = (change: Promise<unknown>): Promise<void> =>
  Promise.race([
    change.then(
      () => undefined,
      () => undefined,
    ),
    new Promise<void>((resolve) => setTimeout(resolve, WINDOW_CHANGE_MS)),
  ]);

export class FirefoxSplitPairs implements SplitPairAdapter {
  async watchClicks(on: boolean): Promise<void> {
    const registered = await firefox.scripting.getRegisteredContentScripts({ ids: [SCRIPT_ID] });
    if (on && registered.length === 0) {
      // Not across sessions: the core registers it again at every start while the flag is on.
      await firefox.scripting.registerContentScripts([
        { id: SCRIPT_ID, js: [SCRIPT_FILE], matches: ["<all_urls>"], runAt: "document_start", persistAcrossSessions: false },
      ]);
    } else if (!on && registered.length > 0) {
      await firefox.scripting.unregisterContentScripts({ ids: [SCRIPT_ID] });
    }
  }

  onLinkClick(listener: (click: LinkClick) => Promise<void> | void): void {
    firefox.runtime.onMessage.addListener((message, sender) => {
      if (!isSplitLinkMessage(message)) return undefined;
      const tab = sender.tab;
      if (tab?.id === undefined || tab.windowId === undefined || tab.cookieStoreId === undefined) {
        return Promise.resolve();
      }
      const click: LinkClick = {
        url: message.url,
        area: message.area,
        tab: { id: tab.id, windowId: tab.windowId, containerId: tab.cookieStoreId, private: tab.incognito ?? false },
      };
      return Promise.resolve(listener(click)).then(() => undefined);
    });
  }

  async openWindow(url: string, containerId: string, bounds: ScreenArea): Promise<number> {
    const window = await firefox.windows
      .create({ url, cookieStoreId: containerId, ...bounds })
      // A window that cannot take the bounds still opens, unplaced.
      .catch(() => firefox.windows.create({ url, cookieStoreId: containerId }));
    if (window.id === undefined) throw new Error("Firefox opened a window with no id");
    return window.id;
  }

  async openTab(windowId: number, url: string, containerId: string): Promise<void> {
    await firefox.tabs.create({ url, cookieStoreId: containerId, windowId, active: true });
    await firefox.windows.update(windowId, { focused: true });
  }

  async place(windowId: number, bounds: ScreenArea): Promise<void> {
    // A maximized or full-screen window ignores new bounds: make it normal first.
    await settled(firefox.windows.update(windowId, { state: "normal" }));
    await settled(firefox.windows.update(windowId, bounds));
  }

  async activeTab(windowId: number): Promise<number | undefined> {
    const [tab] = await firefox.tabs.query({ windowId, active: true }).catch(() => []);
    return tab?.id;
  }

  async moveToNewWindow(tabId: number, bounds: ScreenArea): Promise<number> {
    // windows.create with a tab moves it, without a reload, as a drag out of the tab strip does.
    const window = await firefox.windows
      .create({ tabId, ...bounds })
      .catch(() => firefox.windows.create({ tabId }));
    if (window.id === undefined) throw new Error("Firefox opened a window with no id");
    return window.id;
  }

  onWindowRemoved(listener: (windowId: number) => void): void {
    firefox.windows.onRemoved.addListener(listener);
  }

  async windowExists(windowId: number): Promise<boolean> {
    return firefox.windows.get(windowId).then(
      () => true,
      () => false,
    );
  }
}
