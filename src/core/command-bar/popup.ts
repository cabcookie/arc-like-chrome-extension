// The command bar's key and the toolbar button in the core (ARC-91, choice
// 30): the button's tooltip names the key the user set, as the design's words
// say: "Command bar (⌘⇧L)" on a Mac, "Command bar (Ctrl+Shift+L)" elsewhere.
// The key is also stored for the script in web pages, which takes it there
// (ARC-94). Where the key opens the bar is `open.ts`'s.

import type { StorageAdapter } from "../adapter";
import type { CommandBarAdapter } from "./adapter";
import { COMMAND_BAR_KEY, type StoredCommandBarKey } from "./command-key";

/** The command's name in the manifest; Firefox's Manage Extension Shortcuts lists it. */
export const COMMAND_BAR_COMMAND = "open-command-bar";

/** The toolbar button's tooltip without a key. */
const TOOLTIP = "Command bar";

/** The Mac's symbol for each modifier as the browser names it; Ctrl is ⌘ there, MacCtrl is Control. */
const MAC_SYMBOLS: Record<string, string> = { Ctrl: "⌘", Command: "⌘", MacCtrl: "⌃", Alt: "⌥", Shift: "⇧" };

/** A key as the user reads it: with the Mac's symbols on a Mac, as the browser names it elsewhere. */
export function keyLabel(shortcut: string, mac: boolean): string {
  if (!mac) return shortcut;
  return shortcut
    .split("+")
    .map((part) => MAC_SYMBOLS[part] ?? part)
    .join("");
}

/**
 * Keeps the toolbar button's tooltip naming the key, and the key stored for
 * the script in pages, now and whenever the user changes it.
 */
export function followCommandBarKey(adapter: CommandBarAdapter, storage: StorageAdapter): void {
  const update = async () => {
    const [shortcut, mac] = await Promise.all([adapter.shortcut(), adapter.mac()]);
    const stored: StoredCommandBarKey = shortcut ? { version: 1, shortcut } : { version: 1 };
    await Promise.all([
      adapter.setTooltip(shortcut ? `${TOOLTIP} (${keyLabel(shortcut, mac)})` : TOOLTIP),
      storage.set(COMMAND_BAR_KEY, stored),
    ]);
  };
  const run = () =>
    void update().catch((error: unknown) => {
      console.error("Browse-like-with-Arc: the command bar's key could not be followed", error);
    });
  adapter.onShortcutChange(run);
  run();
}
