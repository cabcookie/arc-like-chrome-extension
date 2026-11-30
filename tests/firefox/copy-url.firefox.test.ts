import { afterAll, beforeAll, expect, it } from "vitest";
import { startFirefox, type Firefox } from "./harness";

// Requirement 7 (ARC-38): Alt+Shift+C, the command's default key on Linux,
// writes the active tab's URL to the clipboard, and the sidebar hears of it.
// Firefox allows the write without the clipboardWrite permission because the
// user pressed the key (spikes/copy-url/); CI runs this test against Firefox
// ESR 140 as well.
let firefox: Firefox;

beforeAll(async () => {
  firefox = await startFirefox();
});

afterAll(() => firefox?.close());

const URL = "data:text/html,<title>A page to copy</title>";

it("copies the active tab's URL on the command's key and tells the sidebar", async () => {
  const sidebar = await firefox.openSidebarPage();
  // The core's reports come over the sidebar port (ARC-46), next to its state.
  await sidebar.evaluate(
    "(window.reports = [], browser.runtime.connect({ name: 'sidebar' }).onMessage.addListener((m) => { if (m.type !== 'sidebarState') window.reports.push(m); }), true)",
  );
  // The clipboard holds something else first; clipboard calls ask for user
  // activation, as a click on the page gives.
  await sidebar.evaluate("navigator.clipboard.writeText('copied before')", { userActivation: true });
  const tab = await firefox.openTab(URL);

  await firefox.pressKey("Alt+Shift+C");

  await expect.poll(() => sidebar.evaluate("window.reports")).toEqual([{ type: "linkCopied", url: URL }]);
  expect(await sidebar.evaluate("navigator.clipboard.readText()", { userActivation: true })).toBe(URL);
  await tab.close();
});
