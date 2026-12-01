import { afterAll, beforeAll, expect, it } from "vitest";
import { startFirefox, type Firefox, type Page } from "./harness";

// Spaces in the sidebar, in a real Firefox (ARC-49): the user creates a Space
// in the New Space card, edits its name and colour, and deletes it with one
// pinned tab; each step lands in Firefox's containers, bookmarks and tabs.
let firefox: Firefox;
let sidebar: Page;

beforeAll(async () => {
  firefox = await startFirefox();
  sidebar = await firefox.openSidebarPage();
});

afterAll(() => firefox?.close());

interface Container {
  cookieStoreId: string;
  name: string;
  color: string;
}

interface Node {
  id: string;
  title: string;
  type: "bookmark" | "folder" | "separator";
}

const containers = () =>
  sidebar.evaluate<Container[]>(
    `browser.contextualIdentities.query({}).then((all) => all.map(({ cookieStoreId, name, color }) => ({ cookieStoreId, name, color })))`,
  );

/** The Space folders under "Spaces" in Other Bookmarks. */
const spaceFolders = () =>
  sidebar.evaluate<Node[]>(`(async () => {
    const root = (await browser.bookmarks.getChildren("unfiled_____")).find((n) => n.title === "Spaces" && n.type === "folder");
    return (await browser.bookmarks.getChildren(root.id)).map(({ id, title, type }) => ({ id, title, type }));
  })()`);

const tabsIn = (cookieStoreId: string) =>
  sidebar.evaluate<{ url: string }[]>(`browser.tabs.query({ cookieStoreId: ${JSON.stringify(cookieStoreId)} })`);

/** Runs code in the sidebar page with helpers that click, right-click, pick and type as the user would. */
const inSidebar = <T>(body: string) =>
  sidebar.evaluate<T>(`(async () => {
    // Svelte draws a change a moment after the event that made it.
    const drawn = () => new Promise((done) => setTimeout(done, 50));
    const dot = (name) => document.querySelector("nav .space[title='" + name + "']");
    const rightClick = async (element) => {
      element.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: 60, clientY: 500 }));
      await drawn();
    };
    const choose = async (label) => {
      [...document.querySelectorAll("[role=menuitem]")].find((i) => i.textContent === label).click();
      await drawn();
    };
    const pick = async (colour) => {
      document.querySelector(".dialog [role=radio][title='" + colour + "']").click();
      await drawn();
    };
    const name = async (text) => {
      document.querySelector(".dialog input").value = text;
    };
    const press = async (label) => {
      [...document.querySelectorAll(".dialog .buttons button")].find((b) => b.textContent === label).click();
      await drawn();
    };
    ${body}
  })()`);

let family: Container;

it("creates a Space from the plus with its name and colour, and switches to it", async () => {
  await expect.poll(() => sidebar.evaluate(`document.querySelectorAll("nav .space.add").length`), { timeout: 5_000 }).toBe(1);

  await inSidebar(`
    document.querySelector("nav .space.add").click();
    await drawn();
    await name("Family");
    await pick("Red");
    document.querySelector(".dialog input").dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
    return true;
  `);

  await expect.poll(async () => (await containers()).filter((c) => c.name === "Family")).toEqual([
    expect.objectContaining({ name: "Family", color: "red" }),
  ]);
  family = (await containers()).find((c) => c.name === "Family")!;
  // The core creates the Space's container first and its folder after it.
  await expect.poll(async () => (await spaceFolders()).map((f) => f.title)).toContain("Family");
  await expect.poll(() => sidebar.evaluate(`document.querySelector(".space-name").textContent`)).toBe("Family");
});

it("renames and recolours the Space in the Edit Space card; its container and folder follow", async () => {
  await inSidebar(`
    await rightClick(dot("Family"));
    await choose("Edit Space…");
    await name("Club");
    await pick("Orange");
    await press("Save");
    return true;
  `);

  await expect.poll(async () => (await containers()).find((c) => c.cookieStoreId === family.cookieStoreId)).toMatchObject({
    name: "Club",
    color: "orange",
  });
  await expect.poll(async () => (await spaceFolders()).map((f) => f.title)).toContain("Club");
  expect((await spaceFolders()).map((f) => f.title)).not.toContain("Family");
});

it("deletes the Space with one pinned tab after the confirmation: tabs, container and folder go", async () => {
  const folder = (await spaceFolders()).find((f) => f.title === "Club")!;
  const docs = (await sidebar.evaluate<Node>(
    `browser.bookmarks.create(${JSON.stringify({ parentId: folder.id, title: "Docs", url: "about:blank#club" })})`,
  )).id;
  await firefox.sendToCore({ type: "openEntry", entryId: docs });
  await expect.poll(() => tabsIn(family.cookieStoreId)).toContainEqual(expect.objectContaining({ url: "about:blank#club" }));

  const card = await inSidebar<string[]>(`
    await rightClick(dot("Club"));
    await choose("Delete Space…");
    await drawn();
    return [...document.querySelectorAll(".dialog h2, .dialog p")].map((e) => e.textContent);
  `);

  expect(card).toEqual([
    "Delete the Space “Club”?",
    "Its tabs close, and you are logged out of every site you used in it.",
    "Its 1 pinned tab is deleted with it. You cannot undo this.",
  ]);
  expect((await spaceFolders()).map((f) => f.id)).toContain(folder.id);

  await inSidebar(`
    await press("Delete Space");
    return true;
  `);

  await expect.poll(async () => (await containers()).some((c) => c.cookieStoreId === family.cookieStoreId)).toBe(false);
  await expect.poll(async () => (await spaceFolders()).map((f) => f.id)).not.toContain(folder.id);
  expect(await sidebar.evaluate(`browser.bookmarks.search({ url: "about:blank#club" })`)).toEqual([]);
  expect(await tabsIn(family.cookieStoreId)).toEqual([]);
  expect(await tabsIn("firefox-default")).not.toContainEqual(expect.objectContaining({ url: "about:blank#club" }));
  await expect.poll(() => sidebar.evaluate(`document.querySelector(".space-name").textContent`)).not.toBe("Club");
});
