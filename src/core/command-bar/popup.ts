// The command bar's key and the toolbar button in the core (ARC-91, choice
// 30): the button's tooltip names the key the user set, as the design's words
// say: "Command bar (⌘⇧L)" on a Mac, "Command bar (Ctrl+Shift+L)" elsewhere.
// Where the key opens the bar is `open.ts`'s.

import type { CommandBarAdapter } from "./adapter";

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

/** Keeps the toolbar button's tooltip naming the key, now and whenever the user changes it. */
export function nameKeyInTooltip(adapter: CommandBarAdapter): void {
  const update = async () => {
    const [shortcut, mac] = await Promise.all([adapter.shortcut(), adapter.mac()]);
    await adapter.setTooltip(shortcut ? `${TOOLTIP} (${keyLabel(shortcut, mac)})` : TOOLTIP);
  };
  const run = () =>
    void update().catch((error: unknown) => {
      console.error("Browse-like-with-Arc: the toolbar button's tooltip could not name the key", error);
    });
  adapter.onShortcutChange(run);
  run();
}
