// The options page's Forget visited pages (ARC-92, frame 32, choice 35): one
// click empties every Space's list of visited pages at once, without a
// confirmation, as nothing in the lists is the user's own data. The button is
// grey while every list is empty (ARC-97): the core answers whether any list
// holds a page, and reports when that changes.

import type { SendToCore } from "./adoption-setting";

/** Registers a listener for the core's reports to the options page. */
export type OnCoreReport = (listener: (report: unknown) => void) => void;

const isHeldReport = (report: unknown): report is { type: "visitedPagesChanged"; held: boolean } =>
  typeof report === "object" &&
  report !== null &&
  (report as { type?: unknown }).type === "visitedPagesChanged" &&
  typeof (report as { held?: unknown }).held === "boolean";

/** Wires up the button, and greys it out while every list is empty. */
export async function showForgetVisitedPages(page: Document, send: SendToCore, onReport: OnCoreReport): Promise<void> {
  const button = page.querySelector<HTMLButtonElement>("button[data-forget-visited]");
  if (!button) throw new Error("The options page has no Forget visited pages button");
  button.disabled = true;
  button.addEventListener("click", () => {
    button.disabled = true;
    void send({ type: "forgetVisitedPages" });
  });
  // A report that comes while the page waits for the answer is newer than it.
  let reported = false;
  onReport((report) => {
    if (!isHeldReport(report)) return;
    reported = true;
    button.disabled = !report.held;
  });
  const { held } = (await send({ type: "visitedPagesHeld" })) as { held: boolean };
  if (!reported) button.disabled = !held;
}
