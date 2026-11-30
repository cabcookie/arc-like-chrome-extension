import { afterAll, beforeAll, expect, it } from "vitest";
import { startFirefox, type Firefox } from "./harness";

// How a Firefox test checks behaviour, not only markup (ARC-3): it calls the
// core in the background script the way the sidebar does, and drives tabs.
let firefox: Firefox;

beforeAll(async () => {
  firefox = await startFirefox();
});

afterAll(() => firefox?.close());

it("reads the core's state from the background script", async () => {
  expect(await firefox.sendToCore({ type: "getState" })).toEqual({
    name: "Browse-like-with-Arc",
  });
});

it("opens and closes tabs that the extension sees", async () => {
  const sidebar = await firefox.openSidebarPage();
  const countTabs = () => sidebar.evaluate<number>("browser.tabs.query({}).then((tabs) => tabs.length)");
  const before = await countTabs();

  const tab = await firefox.openTab("data:text/html,<title>A temporary tab</title>");
  expect(await tab.evaluate("document.title")).toBe("A temporary tab");
  expect(await countTabs()).toBe(before + 1);

  await tab.close();
  expect(await countTabs()).toBe(before);
});
