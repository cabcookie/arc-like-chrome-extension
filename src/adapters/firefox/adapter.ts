// The Firefox adapter: the only code that calls browser.* APIs.

import type { BrowserAdapter, MessageHandler, SidebarPort } from "../../core/adapter";
import { FirefoxBookmarks } from "./bookmarks";
import { buildInfo } from "./build";
import { FirefoxCommandBar } from "./command-bar";
import { FirefoxCommands } from "./commands";
import { FirefoxContainers } from "./containers";
import { FirefoxCopyUrl } from "./copy-url";
import { firefox } from "./firefox";
import { FirefoxImages } from "./images";
import { FirefoxLifecycle } from "./lifecycle";
import { OPTIONS_PORT } from "./options";
import { FirefoxPages } from "./pages";
import { FirefoxSearch } from "./search";
import { SIDEBAR_PORT, sidebarPort } from "./sidebar";
import { FirefoxSplitPairs } from "./split-pairs";
import { FirefoxStorage } from "./storage";
import { FirefoxTabs } from "./tabs";
import { FirefoxTabList } from "./tab-list";
import { FirefoxTabTitles } from "./tab-titles";
import { FirefoxTabVisibility } from "./tab-visibility";
import { FirefoxVisits } from "./visits";

export class FirefoxAdapter implements BrowserAdapter {
  readonly containers = new FirefoxContainers();
  readonly bookmarks = new FirefoxBookmarks();
  readonly tabs = new FirefoxTabs();
  readonly storage = new FirefoxStorage();
  readonly session = new FirefoxStorage("session");
  readonly lifecycle = new FirefoxLifecycle();
  readonly tabList = new FirefoxTabList();
  readonly commands = new FirefoxCommands();
  readonly pages = new FirefoxPages();
  readonly copyUrl = new FirefoxCopyUrl();
  readonly tabVisibility = new FirefoxTabVisibility();
  readonly search = new FirefoxSearch();
  readonly images = new FirefoxImages();
  readonly tabTitles = new FirefoxTabTitles();
  readonly splitPairs = new FirefoxSplitPairs();
  readonly visits = new FirefoxVisits();
  readonly commandBar = new FirefoxCommandBar();

  /** The build's version and channel, read when asked. */
  get build() {
    return buildInfo();
  }

  onMessage(handler: MessageHandler): void {
    firefox.runtime.onMessage.addListener((message: unknown) => handler(message));
  }

  onSidebarConnect(listener: (port: SidebarPort) => void): void {
    firefox.runtime.onConnect.addListener((port) => {
      if (port.name === SIDEBAR_PORT) listener(sidebarPort(port));
    });
  }

  onOptionsConnect(listener: (port: SidebarPort) => void): void {
    firefox.runtime.onConnect.addListener((port) => {
      if (port.name === OPTIONS_PORT) listener(sidebarPort(port));
    });
  }
}
