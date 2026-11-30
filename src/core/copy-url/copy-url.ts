// Copying the current URL (requirement 7, ARC-38): a key writes the URL of the
// focused window's active tab to the clipboard.

import type { BrowserAdapter } from "../adapter";

/** The command's name, as the manifest declares it. */
export const COPY_URL_COMMAND = "copy-url";

/** Writes the focused tab's URL to the clipboard, and returns the URL. */
export async function copyUrl(adapter: BrowserAdapter): Promise<string | undefined> {
  const tab = await adapter.copyUrl.focusedTab();
  const url = tab?.url;
  if (url === undefined) return undefined;
  await adapter.copyUrl.writeText(url);
  return url;
}
