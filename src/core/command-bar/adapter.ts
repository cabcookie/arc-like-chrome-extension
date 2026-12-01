// The part of the browser adapter for the command bar's popup (ARC-91,
// choice 30): the toolbar button that shows the bar, and the key that opens
// it; and the address of the extension's new tab page (ARC-95, choice 29).

export interface CommandBarAdapter {
  /** Opens the command bar as the toolbar button's popup, in the focused window. */
  openPopup(): Promise<void>;
  /**
   * The key the user set for the command bar, as the browser names it, such as
   * "Ctrl+Shift+L", or undefined when it has none.
   */
  shortcut(): Promise<string | undefined>;
  /** Registers a listener for every change of that key in the browser's shortcut settings. */
  onShortcutChange(listener: () => void): void;
  /** Shows the text when the pointer rests on the toolbar button. */
  setTooltip(text: string): Promise<void>;
  /** Whether the browser runs on macOS, where keys are named with symbols. */
  mac(): Promise<boolean>;
  /** The address of the extension's new tab page, which the manifest makes the browser's. */
  newTabPage(): string;
}
