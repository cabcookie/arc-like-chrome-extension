// The Firefox adapter: the only code that calls browser.* APIs.

import type { BrowserAdapter, MessageHandler } from "../../core/adapter";
import { FirefoxBookmarks } from "./bookmarks";
import { FirefoxCommands } from "./commands";
import { FirefoxContainers } from "./containers";
import { FirefoxCopyUrl } from "./copy-url";
import { firefox } from "./firefox";
import { FirefoxLifecycle } from "./lifecycle";
import { FirefoxStorage } from "./storage";
import { FirefoxTabs } from "./tabs";
import { FirefoxTabList } from "./tab-list";

/** Firefox's error when no extension page listens for a runtime message. */
const NO_RECEIVER = "Receiving end does not exist";

export class FirefoxAdapter implements BrowserAdapter {
  readonly containers = new FirefoxContainers();
  readonly bookmarks = new FirefoxBookmarks();
  readonly tabs = new FirefoxTabs();
  readonly storage = new FirefoxStorage();
  readonly session = new FirefoxStorage("session");
  readonly lifecycle = new FirefoxLifecycle();
  readonly tabList = new FirefoxTabList();
  readonly commands = new FirefoxCommands();
  readonly copyUrl = new FirefoxCopyUrl();

  onMessage(handler: MessageHandler): void {
    firefox.runtime.onMessage.addListener((message: unknown) => handler(message));
  }

  async notifySidebar(report: unknown): Promise<void> {
    try {
      await firefox.runtime.sendMessage(report);
    } catch (error) {
      // Without an open sidebar, no page listens, and the report is lost.
      if (!(error instanceof Error && error.message.includes(NO_RECEIVER))) throw error;
    }
  }

  report(message: unknown): void {
    // Firefox rejects the message while no page of the extension listens.
    firefox.runtime.sendMessage(message).catch(() => undefined);
  }
}
