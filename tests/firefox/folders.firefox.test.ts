import { afterAll, beforeAll, expect, it } from "vitest";
import { startFirefox, type Firefox, type Page } from "./harness";

// Folders in the sidebar, in a real Firefox (ARC-48): the user creates,
// renames and deletes a folder with the sidebar's own menu, and each step
// lands in Firefox's bookmarks.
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

interface Node {
  id: string;
  title: string;
  type: "bookmark" | "folder" | "separator";
}

const childrenOf = (folderId: string) =>
  sidebar.evaluate<Node[]>(
    `browser.bookmarks.getChildren(${JSON.stringify(folderId)}).then((c) => c.map(({ id, title, type }) => ({ id, title, type })))`,
  );

/** Runs code in the sidebar page with a helper that right-clicks an element. */
const inSidebar = <T>(body: string) =>
  sidebar.evaluate<T>(`(async () => {
    // Svelte draws a change a moment after the event that made it.
    const drawn = () => new Promise((done) => setTimeout(done, 50));
    const rightClick = async (element) => {
      element.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: 20, clientY: 40 }));
      await drawn();
    };
    const choose = async (label) => {
      [...document.querySelectorAll("[role=menuitem]")].find((i) => i.textContent === label).click();
      await drawn();
    };
    const name = async (text) => {
      const field = document.querySelector("input.inline-field");
      field.value = text;
      field.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
      await drawn();
    };
    ${body}
  })()`);

const rowOf = (id: string) => `document.querySelector("[data-id='${id}'] > .row")`;

let space: Space;
let folder: string;

it("creates a folder from the menu of the pinned tabs, in the Space's folder", async () => {
  space = (await firefox.sendToCore({ type: "createSpace", name: "Folders", color: "blue" })) as Space;
  await firefox.sendToCore({ type: "switchSpace", spaceId: space.id });
  await expect.poll(() => sidebar.evaluate(`document.querySelectorAll(".empty-state").length`), { timeout: 5_000 }).toBe(1);

  await inSidebar(`
    await rightClick(document.querySelector(".pinned"));
    await choose("New folder");
    await name("Projects");
    return true;
  `);

  await expect.poll(() => childrenOf(space.folderId)).toEqual([expect.objectContaining({ title: "Projects", type: "folder" })]);
  folder = (await childrenOf(space.folderId))[0]!.id;
});

it("renames the folder from its menu", async () => {
  await expect.poll(() => sidebar.evaluate(`${rowOf(folder)} !== null`)).toBe(true);

  await inSidebar(`
    await rightClick(${rowOf(folder)});
    await choose("Rename folder");
    await name("Clients");
    return true;
  `);

  await expect.poll(() => childrenOf(space.folderId)).toEqual([expect.objectContaining({ id: folder, title: "Clients" })]);
});

it("deletes the folder with one pinned tab after the confirmation, and the tab stays open", async () => {
  const docs = (await sidebar.evaluate<Node>(
    `browser.bookmarks.create(${JSON.stringify({ parentId: folder, title: "Docs", url: "about:blank#docs" })})`,
  )).id;
  await firefox.sendToCore({ type: "openEntry", entryId: docs });
  await expect.poll(() => sidebar.evaluate(`document.querySelectorAll("[data-id='${docs}'].open").length`)).toBe(1);
  const tabs = () => sidebar.evaluate<{ url: string }[]>(`browser.tabs.query({ cookieStoreId: ${JSON.stringify(space.containerId)} })`);
  expect(await tabs()).toContainEqual(expect.objectContaining({ url: "about:blank#docs" }));

  const card = await inSidebar<string[]>(`
    await rightClick(${rowOf(folder)});
    await choose("Delete folder");
    return [...document.querySelectorAll(".dialog h2, .dialog p")].map((e) => e.textContent);
  `);

  expect(card).toEqual([
    "Delete “Clients”?",
    "The folder holds 1 pinned tab. They are deleted with it.",
    "Their open tabs stay open, as temporary tabs.",
  ]);
  expect(await childrenOf(folder)).toEqual([expect.objectContaining({ id: docs })]);

  await inSidebar(`
    [...document.querySelectorAll(".dialog button")].find((b) => b.textContent === "Delete folder").click();
    return true;
  `);

  await expect.poll(() => childrenOf(space.folderId)).toEqual([]);
  expect(await tabs()).toContainEqual(expect.objectContaining({ url: "about:blank#docs" }));
  await expect.poll(() => sidebar.evaluate(`document.querySelectorAll(".tabs .title").length`)).toBeGreaterThan(0);
});
