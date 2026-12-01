import type { CommandBarAdapter } from "../../src/core/command-bar/adapter";

/** The fake browser's toolbar button and the command bar's key, as the user would see them. */
export class FakeCommandBar {
  /** How many times the extension opened the toolbar button's popup. */
  popupsOpened = 0;
  /** The key the user set for the command bar, as the browser names it, or undefined with none. */
  shortcut: string | undefined = "Ctrl+Shift+L";
  /** Whether the browser runs on macOS. */
  mac = false;
  /** The address of the extension's new tab page (ARC-95). */
  newTabPage = "moz-extension://arc/newtab.html";
  /** The toolbar button's tooltip, once the extension set one. */
  tooltip: string | undefined;
  listeners: (() => void)[] = [];

  /** The user sets another key in the browser's shortcut settings; listeners hear of it. */
  changeShortcut(shortcut: string | undefined): void {
    this.shortcut = shortcut;
    for (const listener of this.listeners) listener();
  }
}

export class FakeCommandBarAdapter implements CommandBarAdapter {
  constructor(private readonly bar: FakeCommandBar) {}

  async openPopup(): Promise<void> {
    this.bar.popupsOpened++;
  }

  async shortcut(): Promise<string | undefined> {
    return this.bar.shortcut;
  }

  onShortcutChange(listener: () => void): void {
    this.bar.listeners.push(listener);
  }

  async setTooltip(text: string): Promise<void> {
    this.bar.tooltip = text;
  }

  async mac(): Promise<boolean> {
    return this.bar.mac;
  }

  newTabPage(): string {
    return this.bar.newTabPage;
  }
}
