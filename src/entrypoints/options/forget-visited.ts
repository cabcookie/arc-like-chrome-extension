// The options page's Forget visited pages (ARC-92, frame 32, choice 35): one
// click empties every Space's list of visited pages at once, without a
// confirmation, as nothing in the lists is the user's own data.

import type { SendToCore } from "./adoption-setting";

/** Wires up the button. */
export function showForgetVisitedPages(page: Document, send: SendToCore): void {
  const button = page.querySelector<HTMLButtonElement>("button[data-forget-visited]");
  if (!button) throw new Error("The options page has no Forget visited pages button");
  button.addEventListener("click", () => {
    void send({ type: "forgetVisitedPages" });
  });
}
