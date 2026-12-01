// The script that takes ⌘L in every web page (ARC-94, choice 28; Ctrl+L on
// Windows and Linux): it cancels that one key before the page and Firefox
// see it, and tells the background script, which shows the command bar over
// the page. It listens in the extension's isolated world, so the page cannot
// see it, and reads nothing from the page. The core registers it only while
// the flag "command-bar" is on; in Firefox's address bar, its own pages and
// the sidebar, no page has the key, and ⌘L stays Firefox's.

import { isCommandKey, type CommandKeyMessage } from "../../core/command-bar/command-key";
import { firefox } from "./firefox";

/** Listens in the capture phase of the window, before the page's own handlers. */
export function watchCommandKey(): void {
  const mac = /Mac/i.test(navigator.platform);
  window.addEventListener(
    "keydown",
    (event) => {
      if (!event.isTrusted || !isCommandKey(event, mac)) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      const message: CommandKeyMessage = { type: "commandKey" };
      firefox.runtime.sendMessage(message).catch(() => undefined);
    },
    true,
  );
}
