import { afterAll, beforeAll, expect, it } from "vitest";
import { startFirefox, type Firefox, type Page } from "./harness";

// Drag and drop in the pinned tabs, in a real Firefox (ARC-45): the sidebar
// page gets the drag events Firefox fires for a drag of a row, sends the move
// to the core, and the bookmark moves in Firefox's bookmarks.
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

const titlesIn = (folderId: string) =>
  sidebar.evaluate<string[]>(`browser.bookmarks.getChildren(${JSON.stringify(folderId)}).then((c) => c.map((n) => n.title))`);

const create = (parentId: string, title: string, url?: string) =>
  sidebar.evaluate<{ id: string }>(`browser.bookmarks.create(${JSON.stringify({ parentId, title, ...(url && { url }) })})`);

/**
 * The ids among `ids` in the order the sidebar shows their rows. The sidebar
 * works out a drop from the tree it shows, so a test drags only once the
 * rows show the order it expects.
 */
const shownOrder = (ids: string[]) =>
  sidebar.evaluate<string[]>(
    `[...document.querySelectorAll("[data-id]")].map((node) => node.dataset.id).filter((id) => ${JSON.stringify(ids)}.includes(id))`,
  );

/**
 * Drags the row of `from` onto the row of `to`, `share` of the way down that
 * row, with the events Firefox fires for a drag, carrying one DataTransfer.
 */
const dragRow = (from: string, to: string, share: number) =>
  sidebar.evaluate(`(() => {
    const row = (id) => document.querySelector(\`[data-id='\${id}'] > .row\`);
    const source = row(${JSON.stringify(from)});
    const target = row(${JSON.stringify(to)});
    const box = target.getBoundingClientRect();
    const clientY = box.top + box.height * ${share};
    const dataTransfer = new DataTransfer();
    const fire = (element, type) =>
      element.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, clientX: box.left + 20, clientY, dataTransfer }));
    fire(source, "dragstart");
    fire(target, "dragenter");
    fire(target, "dragover");
    fire(target, "drop");
    fire(source, "dragend");
    return true;
  })()`);

let space: Space;
let projects: string;
let docs: string;

it("drags an open entry into a collapsed folder: the bookmark moves, the tab stays bound, the folder stays collapsed", async () => {
  space = (await firefox.sendToCore({ type: "createSpace", name: "Work", color: "blue" })) as Space;
  await firefox.sendToCore({ type: "switchSpace", spaceId: space.id });
  projects = (await create(space.folderId, "Projects")).id;
  await create(projects, "Wiki", "about:blank#wiki");
  docs = (await create(space.folderId, "Docs", "about:blank#docs")).id;
  await create(space.folderId, "Mail", "about:blank#mail");
  await firefox.sendToCore({ type: "setFolderOpen", folderId: projects, open: false });
  await firefox.sendToCore({ type: "openEntry", entryId: docs });
  const tabs = () => sidebar.evaluate<{ id: number }[]>(`browser.tabs.query({ cookieStoreId: ${JSON.stringify(space.containerId)} })`);
  const bound = (await firefox.sendToCore({ type: "pinnedTree" })) as { children: { id: string; tabId?: number }[] };
  const boundTabId = bound.children.find((child) => child.id === docs)!.tabId!;
  await expect.poll(() => sidebar.evaluate(`document.querySelectorAll("[data-id='${docs}'].open").length`)).toBe(1);

  await dragRow(docs, projects, 0.5);

  await expect.poll(() => titlesIn(projects)).toEqual(["Wiki", "Docs"]);
  expect(await titlesIn(space.folderId)).toEqual(["Projects", "Mail"]);
  expect(await tabs()).toContainEqual(expect.objectContaining({ id: boundTabId }));
  expect(await firefox.sendToCore({ type: "pinnedTree" })).toMatchObject({
    children: [{ id: projects, children: [{ title: "Wiki" }, { id: docs, open: true, tabId: boundTabId }] }, { title: "Mail" }],
  });
  expect(await sidebar.evaluate(`document.querySelector("[data-id='${projects}']").getAttribute("aria-expanded")`)).toBe("false");
});

it("reorders the Space's folder: a row dragged down lands after the row it is dropped below", async () => {
  const mail = (await sidebar.evaluate<{ id: string }[]>(`browser.bookmarks.search({ title: "Mail" })`))[0]!.id;
  await expect.poll(() => shownOrder([projects, mail])).toEqual([projects, mail]);

  await dragRow(projects, mail, 0.9);

  await expect.poll(() => titlesIn(space.folderId)).toEqual(["Mail", "Projects"]);

  await expect.poll(() => shownOrder([projects, mail])).toEqual([mail, projects]);
  await dragRow(projects, mail, 0.1);

  await expect.poll(() => titlesIn(space.folderId)).toEqual(["Projects", "Mail"]);
});
