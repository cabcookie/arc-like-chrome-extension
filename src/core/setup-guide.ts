// The guided setup (requirement 12, ARC-41): opened once after a fresh
// install, never on an update or when the browser starts. The user reopens it
// from the extension's options page.

import type { BrowserAdapter } from "./adapter";

/** Registers at once for the start report, so the report of an install is not missed. */
export function openSetupGuideOnInstall(adapter: Pick<BrowserAdapter, "lifecycle" | "pages">): void {
  adapter.lifecycle.onStarted((report) => {
    if (report !== "installed") return;
    adapter.pages.openSetupGuide().catch((error: unknown) => {
      console.error("Browse-like-with-Arc: the setup guide did not open", error);
    });
  });
}
