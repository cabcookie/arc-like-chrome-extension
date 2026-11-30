// The Firefox adapter: the only code that calls browser.* APIs.

import type { BrowserAdapter, MessageHandler, SidebarPort } from "../../core/adapter";
import { FirefoxBookmarks } from "./bookmarks";
import { FirefoxCommands } from "./commands";
import { FirefoxContainers } from "./containers";
import { FirefoxCopyUrl } from "./copy-url";
import { firefox } from "./firefox";
import { FirefoxLifecycle } from "./lifecycle";
import { SIDEBAR_PORT, sidebarPort } from "./sidebar";
import { FirefoxStorage } from "./storage";
import { FirefoxTabs } from "./tabs";
import { FirefoxTabList } from "./tab-list";
import { FirefoxTabVisibility } from "./tab-visibility";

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
  readonly tabVisibility = new FirefoxTabVisibility();

  onMessage(handler: MessageHandler): void {
    firefox.runtime.onMessage.addListener((message: unknown) => handler(message));
  }

  onSidebarConnect(listener: (port: SidebarPort) => void): void {
    firefox.runtime.onConnect.addListener((port) => {
      if (port.name === SIDEBAR_PORT) listener(sidebarPort(port));
    });
  }

  report(message: unknown): void {
    // Firefox rejects the message while no page of the extension listens.
    firefox.runtime.sendMessage(message).catch(() => undefined);
  }
}
