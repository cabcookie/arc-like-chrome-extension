import { afterAll, beforeAll, expect, it } from "vitest";
import { startFirefox, type Firefox, type Page } from "./harness";

// Spaces in a real Firefox (ARC-19): the core creates the root folder, and a
// Space's container and bookmark folder, through the Firefox adapter.
let firefox: Firefox;
let sidebar: Page;

beforeAll(async () => {
  firefox = await startFirefox();
  sidebar = await firefox.openSidebarPage();
});

afterAll(() => firefox?.close());

interface Node {
  id: string;
  parentId?: string;
  title: string;
  type?: string;
}

/** The folder "Spaces" in Other Bookmarks, once the core has started. */
async function rootFolder(): Promise<Node | undefined> {
  for (let attempt = 0; attempt < 50; attempt++) {
    const children = await sidebar.evaluate<Node[]>('browser.bookmarks.getChildren("unfiled_____")');
    const root = children.find((n) => n.title === "Spaces" && n.type === "folder");
    if (root) return root;
    await new Promise((done) => setTimeout(done, 100));
  }
  return undefined;
}

it("creates the root folder \"Spaces\" in Other Bookmarks on first start", async () => {
  expect(await rootFolder()).toBeDefined();
});

it("creates a Space with its own container and a folder under \"Spaces\"", async () => {
  const root = await rootFolder();

  const space = (await firefox.sendToCore({ type: "createSpace", name: "Work", color: "blue" })) as {
    containerId: string;
    folderId: string;
  };

  expect(
    await sidebar.evaluate(`browser.contextualIdentities.get(${JSON.stringify(space.containerId)})`),
  ).toMatchObject({ cookieStoreId: space.containerId, name: "Work", color: "blue", icon: "circle" });
  expect(await sidebar.evaluate(`browser.bookmarks.get(${JSON.stringify(space.folderId)})`)).toEqual([
    expect.objectContaining({ id: space.folderId, parentId: root?.id, title: "Work", type: "folder" }),
  ]);
});
