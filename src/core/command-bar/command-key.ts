// The command bar's key in web pages (ARC-94, choice 28): Firefox binds ⌘L to
// "focus the address bar" and gives it to no extension command, but does not
// reserve it, so a script in every page takes it there. It takes ⌘L on a Mac
// and Ctrl+L on Windows and Linux, and no other key.

import { ofType } from "../messages";

/** The key pressed, with the modifiers held. */
export interface CommandKeyPress {
  key: string;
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

/** The page's script tells the core that the user pressed the key in its page. */
export type CommandKeyMessage = { type: "commandKey" };

export function isCommandKeyMessage(message: unknown): message is CommandKeyMessage {
  return ofType(message, "commandKey");
}
