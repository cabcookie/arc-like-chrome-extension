import { afterAll, beforeAll, expect, it } from "vitest";
import { startFirefox, type Firefox, type Page, type SidebarPanel } from "./harness";

// Moving pinned tabs by keyboard in Firefox's own sidebar (ARC-61, choice 19
// of the mock-up). On Windows and Linux Alt+← and Alt+→ are Firefox's Back
// and Forward: the sidebar takes them while a pinned row has the focus, and
// Firefox keeps them everywhere else. The harness's Firefox runs on Linux.
let firefox: Firefox;
let panel: SidebarPanel;
let tab: Page;

beforeAll(async () => {
  firefox = await startFirefox();
});

afterAll(() => firefox?.close());

const FIRST = "data:text/html,<title>First</title>first";
const SECOND = "data:text/html,<title>Second</title>second";

interface Tree {
  id: string;
  children: { id: string; title: string; children?: { title: string }[] }[];
}

const tree = () => firefox.sendToCore({ type: "pinnedTree" }) as Promise<Tree>;
const titles = async () => (await tree()).children.map((child) => [child.title, ...(child.children ?? []).map((inner) => inner.title)]);
const tabUrl = () => firefox.runPrivileged<string>(`Services.wm.getMostRecentWindow("navigator:browser").gBrowser.selectedBrowser.currentURI.spec`);
const create = (parentId: string, title: string, url?: string) =>
  panel.evaluate<{ id: string }>(`(window) => window.browser.bookmarks.create(${JSON.stringify({ parentId, title, ...(url && { url }) })})`);

/** Gives the row of `id` in Firefox's sidebar the keyboard focus, as Tab and the arrow keys do. */
async function focusRow(id: string): Promise<void> {
  await panel.focus();
  await panel.evaluate(`(window) => (window.document.querySelector('[role="treeitem"][data-id=${JSON.stringify(id)}]').focus(), true)`);
  expect(await panel.evaluate(`(window) => window.document.activeElement?.dataset.id`)).toBe(id);
}

let docs: string;

it("moves the focused row with Alt+← and Alt+→, and the tab does not go back or forward", async () => {
  tab = await firefox.openTab(FIRST);
  await tab.navigate(SECOND);
  panel = await firefox.openSidebar();
  const root = (await tree()).id;
  const reading = (await create(root, "Reading")).id;
  await create(reading, "Wiki", "about:blank#wiki");
  docs = (await create(reading, "Docs", "about:blank#docs")).id;
  await expect.poll(titles).toEqual([["Reading", "Wiki", "Docs"]]);
  await tab.activate();
  await expect.poll(() => panel.evaluate(`(window) => Boolean(window.document.querySelector('[data-id=${JSON.stringify(docs)}]'))`)).toBe(true);
  expect(await tabUrl()).toBe(SECOND);

  await focusRow(docs);
  await firefox.pressKey("Alt+ArrowLeft");

  await expect.poll(titles).toEqual([["Reading", "Wiki"], ["Docs"]]);
  expect(await tabUrl()).toBe(SECOND);
  await expect.poll(() => panel.evaluate(`(window) => window.document.activeElement?.dataset.id`)).toBe(docs);
  expect(await panel.evaluate(`(window) => window.document.querySelector('[role="status"]').textContent`)).toBe("Moved out of “Reading”");

  await firefox.pressKey("Alt+ArrowRight");

  await expect.poll(titles).toEqual([["Reading", "Wiki", "Docs"]]);
  expect(await tabUrl()).toBe(SECOND);
});

it("takes Alt+← even where the row cannot move, and leaves it to Firefox once the focus is in the page", async () => {
  await focusRow(docs);
  await firefox.pressKey("Alt+ArrowUp");
  await expect.poll(titles).toEqual([["Reading", "Docs", "Wiki"]]);

  const reading = (await tree()).children[0]!.id;
  await focusRow(reading);
  await firefox.pressKey("Alt+ArrowLeft");
  await new Promise((resolve) => setTimeout(resolve, 500));
  expect(await tabUrl()).toBe(SECOND);

  await firefox.focusPage();
  await firefox.pressKey("Alt+ArrowLeft");

  await expect.poll(tabUrl).toBe(FIRST);
  expect(await titles()).toEqual([["Reading", "Docs", "Wiki"]]);
});
