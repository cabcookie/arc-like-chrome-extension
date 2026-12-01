// The script that takes the command bar's keys in every web page (ARC-94,
// choice 28): ⌘L (Ctrl+L on Windows and Linux) and the command bar's own key,
// ⌘⇧L unless the user set another, which the core stores for it. It cancels
// the key before the page and Firefox see it, so Firefox fires no command,
// and tells the background script, which shows the command bar over the page.
// It listens in the extension's isolated world, so the page cannot see it,
// and reads nothing from the page. The core registers it only while the flag
// "command-bar" is on; in Firefox's address bar, its own pages and the
// sidebar, no page has the key: ⌘L stays Firefox's, and the command bar's
// own key fires its command.

import {
  COMMAND_BAR_KEY,
  isCommandKey,
  matchesShortcut,
  type CommandKeyMessage,
  type StoredCommandBarKey,
} from "../../core/command-bar/command-key";
import { firefox } from "./firefox";

const shortcutOf = (value: unknown): string | undefined =>
  typeof value === "object" && value !== null ? (value as Partial<StoredCommandBarKey>).shortcut : undefined;

/**
 * Answers whether a key is one of the command bar's: ⌘L, or its own key as
 * stored now, followed as the user changes it.
 */
export function commandBarKeys(): (event: KeyboardEvent) => boolean {
  const mac = /Mac/i.test(navigator.platform);
  let shortcut: string | undefined;
  firefox.storage.local.get(COMMAND_BAR_KEY).then(
    (stored) => (shortcut = shortcutOf(stored[COMMAND_BAR_KEY])),
    () => undefined,
  );
  firefox.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && COMMAND_BAR_KEY in changes) shortcut = shortcutOf(changes[COMMAND_BAR_KEY]?.newValue);
  });
  return (event) => isCommandKey(event, mac) || matchesShortcut(event, shortcut, mac);
}

/** Listens in the capture phase of the window, before the page's own handlers. */
export function watchCommandKey(): void {
  const isBarKey = commandBarKeys();
  window.addEventListener(
    "keydown",
    (event) => {
      if (!event.isTrusted || !isBarKey(event)) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      const message: CommandKeyMessage = { type: "commandKey" };
      firefox.runtime.sendMessage(message).catch(() => undefined);
    },
    true,
  );
}
