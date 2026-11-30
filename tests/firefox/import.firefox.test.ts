import { afterAll, beforeAll, expect, it } from "vitest";
import { startFirefox, type Firefox, type Page } from "./harness";

// Importing a bookmark folder into a Space in a real Firefox (ARC-59, frames
// 14 to 16): the user picks a folder in the import card; its bookmarks and
// subfolder are copied to the end of the Space's folder, the folder in Other
// Bookmarks stays as it was, and Undo deletes the copies again.
let firefox: Firefox;
let sidebar: Page;

beforeAll(async () => {
  firefox = await startFirefox();
  sidebar = await firefox.openSidebarPage();
});

afterAll(() => firefox?.close());

/** A tree without ids, to compare a folder before and after. */
type Shape = { title: string; type: string; url?: string; children?: Shape[] };

/** The node's tree as Firefox has it, without ids. */
const shapeOf = (id: string) =>
  sidebar.evaluate<Shape>(`(async () => {
    const shape = (n) => ({ title: n.title, type: n.type, ...(n.url ? { url: n.url } : {}), ...(n.children ? { children: n.children.map(shape) } : {}) });
    return shape((await browser.bookmarks.getSubTree(${JSON.stringify(id)}))[0]);
  })()`);

/** The active Space's folder id. */
const activeFolderId = async () => {
  const stored = await sidebar.evaluate<{ spaces: { spaces: { id: string; folderId: string }[]; activeSpaceId: string } }>(
    `browser.storage.local.get("spaces")`,
  );
  return stored.spaces.spaces.find((s) => s.id === stored.spaces.activeSpaceId)!.folderId;
};

/** Runs code in the sidebar page with helpers that act as the user would. */
const inSidebar = <T>(body: string) =>
  sidebar.evaluate<T>(`(async () => {
    const drawn = () => new Promise((done) => setTimeout(done, 50));
    const row = (title) => [...document.querySelectorAll(".dialog [role=treeitem] > .row")].find((r) => r.querySelector(".title").textContent === title);
    ${body}
  })()`);

/** Opens the import card from the active Space's dot. */
const openCard = () =>
  inSidebar(`
    const dot = document.querySelector("nav .space.active");
    dot.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: 60, clientY: 500 }));
    await drawn();
    [...document.querySelectorAll("[role=menuitem]")].find((i) => i.textContent === "Import bookmark folder…").click();
    for (let i = 0; i < 40 && !document.querySelector(".dialog [role=tree]"); i++) await drawn();
    return true;
  `);

it("imports a folder with a subfolder through the card, leaves the folder as it was, and Undo deletes the copies", async () => {
  await expect.poll(() => sidebar.evaluate(`document.querySelectorAll("nav .space.active").length`), { timeout: 5_000 }).toBe(1);
  const source = await sidebar.evaluate<string>(`(async () => {
    const folder = await browser.bookmarks.create({ parentId: "unfiled_____", title: "Old work links", type: "folder" });
    await browser.bookmarks.create({ parentId: folder.id, title: "Team wiki", url: "https://wiki.example/" });
    await browser.bookmarks.create({ parentId: folder.id, type: "separator" });
    const travel = await browser.bookmarks.create({ parentId: folder.id, title: "Travel", type: "folder" });
    await browser.bookmarks.create({ parentId: travel.id, title: "Flights", url: "https://flights.example/" });
    await browser.bookmarks.create({ parentId: folder.id, title: "Expenses", url: "https://expenses.example/" });
    return folder.id;
  })()`);
  const before = await shapeOf(source);
  const space = await activeFolderId();

  await openCard();
  const listed = await inSidebar<string[]>(`
    row("Other Bookmarks").querySelector(".chevron").click();
    await drawn();
    return [...document.querySelectorAll(".dialog [role=treeitem] > .row")].map((r) => r.querySelector(".title").textContent + " · " + r.querySelector(".hint").textContent);
  `);
  expect(listed).toContain("Old work links · 3 bookmarks");
  expect(listed.some((line) => line.startsWith("Spaces"))).toBe(false);

  await inSidebar(`
    row("Old work links").click();
    await drawn();
    [...document.querySelectorAll(".dialog .buttons button")].find((b) => b.textContent === "Import").click();
    return true;
  `);

  await expect.poll(() => shapeOf(space)).toMatchObject({
    children: [
      { title: "Team wiki", type: "bookmark", url: "https://wiki.example/" },
      { title: "Travel", type: "folder", children: [{ title: "Flights", type: "bookmark", url: "https://flights.example/" }] },
      { title: "Expenses", type: "bookmark", url: "https://expenses.example/" },
    ],
  });
  expect((await shapeOf(space)).children).toHaveLength(3);
  expect(await shapeOf(source)).toEqual(before);
  await expect.poll(() => sidebar.evaluate(`document.querySelector(".toast span")?.textContent`)).toBe("3 bookmarks imported");

  await sidebar.evaluate(`(document.querySelector(".toast button").click(), true)`);

  await expect.poll(async () => (await shapeOf(space)).children ?? []).toEqual([]);
  expect(await shapeOf(source)).toEqual(before);
});

it("imports a folder of 500 bookmarks while the sidebar keeps answering", async () => {
  const source = await sidebar.evaluate<string>(`(async () => {
    const folder = await browser.bookmarks.create({ parentId: "unfiled_____", title: "Five hundred", type: "folder" });
    for (let i = 0; i < 500; i++) await browser.bookmarks.create({ parentId: folder.id, title: "Page " + i, url: "https://example.com/" + i });
    return folder.id;
  })()`);
  const space = await activeFolderId();

  const result = await sidebar.evaluate<{ ms: number; count: number; longestGap: number }>(`(async () => {
    // The page's frames keep coming while the core copies: the longest gap between two shows whether the sidebar froze.
    let last = performance.now();
    let longestGap = 0;
    let running = true;
    const frame = () => {
      const now = performance.now();
      longestGap = Math.max(longestGap, now - last);
      last = now;
      if (running) requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
    const start = performance.now();
    const answer = await browser.runtime.sendMessage({ type: "importFolder", spaceId: (await browser.storage.local.get("spaces")).spaces.activeSpaceId, folderId: ${JSON.stringify(source)} });
    const ms = performance.now() - start;
    running = false;
    return { ms, count: answer.count, longestGap };
  })()`);

  console.log(`ARC-59: 500 bookmarks imported in ${Math.round(result.ms)} ms; longest gap between sidebar frames ${Math.round(result.longestGap)} ms`);
  expect(result.count).toBe(500);
  expect((await shapeOf(space)).children).toHaveLength(500);
  expect(result.longestGap).toBeLessThan(500);
}, 120_000);
