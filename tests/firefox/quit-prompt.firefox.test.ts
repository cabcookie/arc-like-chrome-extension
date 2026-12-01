import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, expect, it } from "vitest";
import { startFirefox, type Firefox } from "./harness";
import { checkCleanExit } from "./quit";

// ARC-90: the owner's Firefox hung on quit, waiting in permitUnload for a
// page's "Leave page?" prompt (a beforeunload handler) that the owner never
// saw. A tab of another Space is hidden (tabHide), so this test checks that
// its prompt is still shown at quit: Firefox selects the hidden tab, shows it
// again and puts the prompt in it, and the extension does not hide it again.
// The harness leaves prompts to the test here; WebDriver would otherwise
// accept a beforeunload prompt on its own and hide the case.
let server: Server;
let origin: string;
let firefox: Firefox;

beforeAll(async () => {
  server = createServer((request, response) => {
    response.setHeader("Content-Type", "text/html");
    response.end(
      `<!doctype html><html><head><title>${request.url}</title></head><body>` +
        `<button id="type" style="font-size: 40px">Type</button>` +
        `<script>addEventListener("beforeunload", (event) => event.preventDefault());</script></body></html>`,
    );
  });
  await new Promise<void>((listening) => server.listen(0, "127.0.0.1", listening));
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  firefox = await startFirefox({ unhandledPrompts: "ignore" });
});

afterAll(async () => {
  await firefox?.close();
  server?.close();
});

interface Space {
  id: string;
  containerId: string;
}

interface TabView {
  url: string;
  hidden: boolean;
  selected: boolean;
  prompts: number;
}

/** Every tab of the browser window: whether it is hidden or selected, and how many prompts it shows. */
const tabs = () =>
  firefox.runPrivileged<TabView[]>(`(() => {
    const { gBrowser } = Services.wm.getMostRecentWindow("navigator:browser");
    return [...gBrowser.tabs].map((tab) => ({
      url: tab.linkedBrowser.currentURI.spec,
      hidden: tab.hidden,
      selected: tab.selected,
      prompts: gBrowser.getTabDialogBox(tab.linkedBrowser).getContentDialogManager()._dialogs.length,
    }));
  })()`);

it("shows a hidden tab's leave-page prompt on quit, and quits once it is answered", async () => {
  const work = (await firefox.sendToCore({ type: "createSpace", name: "Work", color: "blue" })) as Space;
  const home = (await firefox.sendToCore({ type: "createSpace", name: "Home", color: "red" })) as Space;
  await firefox.switchToEmptySpace(work);
  const url = `${origin}/form`;
  const page = await firefox.openTabIn(url, work.containerId);
  await page.activate();
  // Firefox asks only for a page the user has interacted with.
  await page.click("#type");
  await firefox.switchToEmptySpace(home);
  expect((await tabs()).find((tab) => tab.url === url)).toMatchObject({ hidden: true, selected: false });

  const quitting = firefox.quit({ timeoutMs: 20_000 });

  await expect.poll(async () => (await tabs()).find((tab) => tab.url === url)?.prompts, { timeout: 10_000 }).toBe(1);
  // A moment for the extension to react to Firefox selecting the tab.
  await new Promise((settled) => setTimeout(settled, 1000));
  expect((await tabs()).find((tab) => tab.url === url)).toMatchObject({ hidden: false, selected: true, prompts: 1 });
  const { activeSpaceId } = (await firefox.sendToCore({ type: "sidebarState" })) as { activeSpaceId: string };
  console.log(`ARC-90: the sidebar's active Space while the prompt shows: ${activeSpaceId === work.id ? "the tab's Space" : activeSpaceId === home.id ? "the Space the user was in" : activeSpaceId}`);

  // The user leaves the page.
  await firefox.runPrivileged(`(() => {
    const { gBrowser } = Services.wm.getMostRecentWindow("navigator:browser");
    const [dialog] = gBrowser.getTabDialogBox(gBrowser.selectedBrowser).getContentDialogManager()._dialogs;
    dialog.frameContentWindow.document.querySelector("dialog").acceptDialog();
    return true;
  })()`);

  const result = await quitting;
  expect(() => checkCleanExit(result)).not.toThrow();
}, 60_000);
