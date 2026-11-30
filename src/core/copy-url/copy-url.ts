// Copying the current URL (requirement 7, ARC-38): a key writes the URL of the
// focused window's active tab to the clipboard.

import type { BrowserAdapter } from "../adapter";
import type { FocusedTab } from "./adapter";

/** The command's name, as the manifest declares it. */
export const COPY_URL_COMMAND = "copy-url";

/**
 * Firefox's empty pages: a new tab, the home page, a blank tab. Their URLs
 * mean nothing to the user, so there is nothing to paste.
 */
const EMPTY_PAGES = new Set(["about:blank", "about:newtab", "about:home", "about:privatebrowsing"]);

/** The URL to copy from the tab, or undefined when it has none worth pasting. */
function pasteableUrl(tab: FocusedTab | undefined): string | undefined {
  if (!tab || tab.private) return undefined;
  const { url } = tab;
  return url && !EMPTY_PAGES.has(url) ? url : undefined;
}

/**
 * Writes the focused tab's URL to the clipboard and returns the URL. Leaves
 * the clipboard as it was, and returns undefined, in a private window, for an
 * empty page, and when no window has focus.
 */
export async function copyUrl(adapter: BrowserAdapter): Promise<string | undefined> {
  const url = pasteableUrl(await adapter.copyUrl.focusedTab());
  if (url === undefined) return undefined;
  await adapter.copyUrl.writeText(url);
  return url;
}
