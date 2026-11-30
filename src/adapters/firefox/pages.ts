// The extension's own pages, opened in a tab.

import type { PageAdapter } from "../../core/adapter";
import { firefox } from "./firefox";

/** The setup page's path in the build (src/entrypoints/setup/). */
export const SETUP_GUIDE_PATH = "/setup.html";

export class FirefoxPages implements PageAdapter {
  async openSetupGuide(): Promise<void> {
    // An extension page belongs to no Space, so it opens in the default container.
    await firefox.tabs.create({ url: firefox.runtime.getURL(SETUP_GUIDE_PATH), active: true });
  }
}
