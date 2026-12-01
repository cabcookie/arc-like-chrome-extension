// Where the command bar opens (ARC-94, choices 28 and 30): over the web page
// the key was pressed in, as an overlay, and as the toolbar button's popup
// where the overlay cannot run: on Firefox's own pages and the extension's,
// where the page refuses it, and where its field does not get the keyboard,
// as when Firefox's address bar has it. Nothing opens while the flag
// "command-bar" is off.

import { COMMAND_BAR_FEATURE } from "../experimental/features";
import type { ExperimentalFlags } from "../experimental/flags";
import type { CommandBarAdapter, CommandTab } from "./adapter";

/** Whether the overlay may run in a page at the address: a web page or a file. */
export function overlayMayRun(url: string | undefined): boolean {
  return url !== undefined && /^(https?|file):/i.test(url);
}

/**
 * Opens the command bar for a key pressed in the tab, or where no tab is
 * active. Where no overlay can run, the popup opens before anything waits:
 * Firefox ESR 140 opens it only while it handles the key press.
 */
export async function openCommandBar(
  adapter: CommandBarAdapter,
  flags: ExperimentalFlags,
  tab?: CommandTab,
): Promise<void> {
  if (!flags.isOn(COMMAND_BAR_FEATURE)) return;
  if (tab && overlayMayRun(tab.url) && (await adapter.showOverlay(tab.id))) return;
  await adapter.openPopup();
}

/** Runs the script that takes ⌘L in web pages while the flag is on, and only then. */
export async function watchCommandKey(adapter: CommandBarAdapter, flags: ExperimentalFlags): Promise<void> {
  await adapter.watchCommandKey(flags.isOn(COMMAND_BAR_FEATURE)).catch((error: unknown) => {
    console.error("Browse-like-with-Arc: the command bar's key could not be watched in pages", error);
  });
}
