// The command bar's keys in web pages (ARC-94, choice 28): Firefox binds ⌘L
// to "focus the address bar" and gives it to no extension command, but does
// not reserve it, so a script in every page takes it there: ⌘L on a Mac and
// Ctrl+L on Windows and Linux. The same script takes the command bar's own key
// (⌘⇧L unless the user set another), so that Firefox fires the key's command
// only where no web page has the keyboard: the core then opens the toolbar
// popup at once, which Firefox ESR 140 allows only while it handles the key.

import { ofType } from "../messages";

/** The key pressed, with the modifiers held. */
export interface CommandKeyPress {
  key: string;
  /** The key's place on the keyboard, such as "KeyL" or "Digit7", whatever character it types. */
  code: string;
  metaKey: boolean;
  ctrlKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
}

/** Whether the key is the command bar's: ⌘L on a Mac, Ctrl+L elsewhere, with no other modifier. */
export function isCommandKey(press: CommandKeyPress, mac: boolean): boolean {
  if (press.key.toLowerCase() !== "l" || press.shiftKey || press.altKey) return false;
  return mac ? press.metaKey && !press.ctrlKey : press.ctrlKey && !press.metaKey;
}

/** The storage.local key that holds the command bar's own key for the script in pages. */
export const COMMAND_BAR_KEY = "commandBarKey";

/** What COMMAND_BAR_KEY holds: the key as the browser names it, none once the user removed it. */
export interface StoredCommandBarKey {
  version: 1;
  shortcut?: string;
}

/**
 * Whether the key is the shortcut, as the browser names it, such as
 * "Ctrl+Shift+L": exactly its modifiers (on a Mac, Ctrl is ⌘ and MacCtrl is
 * Control), and its letter or digit, by character or by place. A shortcut
 * that ends in another key, such as F5, matches nothing here; its command
 * opens the popup.
 */
export function matchesShortcut(press: CommandKeyPress, shortcut: string | undefined, mac: boolean): boolean {
  if (!shortcut) return false;
  const parts = shortcut.split("+");
  const last = parts.pop() ?? "";
  if (!/^[A-Z0-9]$/.test(last)) return false;
  const held = new Set(parts);
  const meta = mac && (held.has("Ctrl") || held.has("Command"));
  const ctrl = mac ? held.has("MacCtrl") : held.has("Ctrl");
  if (press.metaKey !== meta || press.ctrlKey !== ctrl) return false;
  if (press.altKey !== held.has("Alt") || press.shiftKey !== held.has("Shift")) return false;
  const place = /\d/.test(last) ? `Digit${last}` : `Key${last}`;
  return press.key.toUpperCase() === last || press.code === place;
}

/** The page's script tells the core that the user pressed the key in its page. */
export type CommandKeyMessage = { type: "commandKey" };

export function isCommandKeyMessage(message: unknown): message is CommandKeyMessage {
  return ofType(message, "commandKey");
}
