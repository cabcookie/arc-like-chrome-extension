// The command bar's popup through Firefox's action, commands and runtime APIs
// (ARC-91, choice 30). `action` and `commands` are manifest keys, not
// permissions.

import type { CommandBarAdapter } from "../../core/command-bar/adapter";
import { COMMAND_BAR_COMMAND } from "../../core/command-bar/popup";
import { firefox } from "./firefox";

export class FirefoxCommandBar implements CommandBarAdapter {
  async openPopup(): Promise<void> {
    await firefox.action.openPopup();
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
