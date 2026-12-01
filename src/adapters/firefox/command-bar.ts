// The command bar through Firefox's action, commands, scripting and runtime
// APIs (ARC-91, ARC-94; choices 28 and 30). `action` and `commands` are
// manifest keys, not permissions; the overlay and the script that takes ⌘L
// run in pages with `scripting` and the host permission `<all_urls>` the
// manifest already has.

import type { CommandBarAdapter, CommandTab } from "../../core/command-bar/adapter";
import { isCommandKeyMessage } from "../../core/command-bar/command-key";
import { COMMAND_BAR_COMMAND } from "../../core/command-bar/popup";
import { isCloseOverlayMessage, OVERLAY_SCRIPT } from "./command-bar-overlay-names";
import { firefox } from "./firefox";

const KEY_SCRIPT_ID = "command-key";
const KEY_SCRIPT_FILE = "content-scripts/command-key.js";

export class FirefoxCommandBar implements CommandBarAdapter {
  async openPopup(): Promise<void> {
    await firefox.action.openPopup();
  }

  async showOverlay(tabId: number): Promise<boolean> {
    try {
      const [injection] = await firefox.scripting.executeScript({ target: { tabId }, files: [OVERLAY_SCRIPT] });
      return injection?.result === true;
    } catch {
      // Firefox keeps scripts from its own pages, the PDF viewer, reader
      // view, its restricted domains and sites the user withheld.
      return false;
    }
  }

  async watchCommandKey(on: boolean): Promise<void> {
    const registered = await firefox.scripting.getRegisteredContentScripts({ ids: [KEY_SCRIPT_ID] });
    if (on && registered.length === 0) {
      // Not across sessions: the core registers it again at every start while the flag is on.
      await firefox.scripting.registerContentScripts([
        { id: KEY_SCRIPT_ID, js: [KEY_SCRIPT_FILE], matches: ["<all_urls>"], runAt: "document_start", persistAcrossSessions: false },
      ]);
    } else if (!on && registered.length > 0) {
      await firefox.scripting.unregisterContentScripts({ ids: [KEY_SCRIPT_ID] });
    }
  }

  /**
   * Hears the messages the command bar's scripts in a page send: ⌘L from the
   * script that takes it, and the overlay's bar page asking to close the
   * overlay, which it cannot do itself, since Firefox gives an extension page
   * in a web page's iframe no `tabs`: the request goes on to the overlay's
   * script in that tab.
   */
  onCommandKey(listener: (tab: CommandTab) => Promise<void> | void): void {
    firefox.runtime.onMessage.addListener((message, sender) => {
      const isKey = isCommandKeyMessage(message);
      if (!isKey && !isCloseOverlayMessage(message)) return undefined;
      const id = sender.tab?.id;
      if (id === undefined) return Promise.resolve();
      if (!isKey) return firefox.tabs.sendMessage(id, message).then(() => undefined);
      return Promise.resolve(listener({ id, url: sender.tab?.url })).then(() => undefined);
    });
  }

  async shortcut(): Promise<string | undefined> {
    const command = (await firefox.commands.getAll()).find((c) => c.name === COMMAND_BAR_COMMAND);
    // Firefox gives an empty shortcut once the user removed the key.
    return command?.shortcut || undefined;
  }

  onShortcutChange(listener: () => void): void {
    firefox.commands.onChanged.addListener(({ name }) => {
      if (name === COMMAND_BAR_COMMAND) listener();
    });
  }

  async setTooltip(text: string): Promise<void> {
    await firefox.action.setTitle({ title: text });
  }

  async mac(): Promise<boolean> {
    return (await firefox.runtime.getPlatformInfo()).os === "mac";
  }

  newTabPage(): string {
    // WXT writes the newtab entrypoint as newtab.html, named in chrome_url_overrides.
    return firefox.runtime.getURL("/newtab.html");
  }
}
