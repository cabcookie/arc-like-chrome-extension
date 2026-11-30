import { afterAll, beforeAll, expect, it } from "vitest";
import { startFirefox, type Firefox, type Page } from "./harness";

// The sidebar panel in a real Firefox (ARC-33): the built extension's
// sidebar page shows the core's state and acts on it through the Firefox
// adapter. The harness opens the page in a tab; Firefox's sidebar shows the
// same page.
let firefox: Firefox;
let sidebar: Page;

beforeAll(async () => {
  firefox = await startFirefox();
  sidebar = await firefox.openSidebarPage();
});

afterAll(() => firefox?.close());

interface Space {
  id: string;
  containerId: string;
  folderId: string;
}

interface FirefoxTab {
  id: number;
  url: string;
}

const text = (selector: string) => sidebar.evaluate<string | null>(`document.querySelector(${JSON.stringify(selector)})?.textContent ?? null`);
const count = (selector: string) => sidebar.evaluate<number>(`document.querySelectorAll(${JSON.stringify(selector)}).length`);
const click = (selector: string) =>
  sidebar.evaluate(`(document.querySelector(${JSON.stringify(selector)}).click(), true)`);
const tabsIn = (containerId: string) =>
  sidebar.evaluate<FirefoxTab[]>(`browser.tabs.query({ cookieStoreId: ${JSON.stringify(containerId)} })`);

it("starts with the Space \"Personal\" and its empty state", async () => {
  await expect.poll(() => text(".space-name")).toBe("Personal");
  expect(await text(".empty-state h2")).toBe("Nothing pinned yet");
  expect(await count("nav[aria-label='Spaces'] .space:not(.add)")).toBe(1);
});

let work: Space;

it("shows a new Space at once, and switches to it on a click", async () => {
  work = (await firefox.sendToCore({ type: "createSpace", name: "Work", color: "green" })) as Space;
  await expect.poll(() => count("nav[aria-label='Spaces'] .space:not(.add)")).toBe(2);

  await click("nav[aria-label='Spaces'] .space[title='Work']");

  await expect.poll(() => text(".space-name")).toBe("Work");
  expect(await sidebar.evaluate("document.querySelector(\".space[title='Work']\").getAttribute('aria-current')")).toBe("true");
  // Work had no tab, so the switch opened one there (ARC-39); the next tests start without it.
  await expect.poll(() => tabsIn(work.containerId)).toHaveLength(1);
  const [opened] = await tabsIn(work.containerId);
  await sidebar.evaluate(`browser.tabs.remove(${opened!.id})`);
});

it("opens an entry as its bound tab on a click, and closes the tab with the close button", async () => {
  const entry = await sidebar.evaluate<{ id: string }>(
    `browser.bookmarks.create({ parentId: ${JSON.stringify(work.folderId)}, title: "Blank", url: "about:blank" })`,
  );
  const row = `[data-id='${entry.id}'] > .row`;
  await expect.poll(() => count(row)).toBe(1);

  await click(row);

  await expect.poll(() => tabsIn(work.containerId)).toEqual([expect.objectContaining({ url: "about:blank" })]);
  await expect.poll(() => count(`[data-id='${entry.id}'].open`)).toBe(1);

  await click(`[data-id='${entry.id}'] button[title='Close tab']`);

  await expect.poll(() => tabsIn(work.containerId)).toEqual([]);
  await expect.poll(() => count(`[data-id='${entry.id}'].closed`)).toBe(1);
});

it("opens a temporary tab in the active Space with \"New tab\", and lists it", async () => {
  await click(".new-tab");

  await expect.poll(() => tabsIn(work.containerId)).toHaveLength(1);
  const [tab] = await tabsIn(work.containerId);
  await expect.poll(() => count(`[data-tab='${tab!.id}']`)).toBe(1);
});
