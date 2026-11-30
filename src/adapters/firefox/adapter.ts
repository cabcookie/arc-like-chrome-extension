// The Firefox adapter: the only code that calls browser.* APIs.

import { browser } from "wxt/browser";
import type { BrowserAdapter, MessageHandler } from "../../core/adapter";

export class FirefoxAdapter implements BrowserAdapter {
  onMessage(handler: MessageHandler): void {
    browser.runtime.onMessage.addListener((message: unknown) =>
      handler(message),
    );
  }
}
