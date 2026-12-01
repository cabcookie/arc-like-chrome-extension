import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, expect, it } from "vitest";
import { startFirefox, type Firefox, type Page } from "./harness";

// A probe of how part 6 of the sidebar proposal stores a pinned split pair
// (choice 47 in docs/design/sidebar.md, ARC-86): a folder in the Space's
// folder whose title starts with "◫ ", holding the left page's bookmark and
// then the right page's. It checks what the proposal relies on in Firefox:
// the marker and the order come back from Firefox's bookmarks as written; a
// version without split pairs shows the folder as an ordinary folder with two
// pinned tabs, so nothing is lost; and Cmd+D on one page of the pair opens
// Firefox's Edit bookmark on that page's bookmark alone, so its Remove takes
// only that page.
let firefox: Firefox;
let sidebar: Page;
let server: Server;
let origin: string;
let space: { id: string; containerId: string; folderId: string };
let pair: { id: string; left: string; right: string };

const TITLE = "◫ Review + Spec";

beforeAll(async () => {
  server = createServer((request, response) => {
    response.setHeader("Content-Type", "text/html");
    response.end(`<!doctype html><title>${request.url}</title><p>${request.url}</p>`);
  });
  await new Promise<void>((listening) => server.listen(0, "127.0.0.1", listening));
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  firefox = await startFirefox();
  sidebar = await firefox.openSidebarPage();
  space = (await firefox.sendToCore({ type: "createSpace", name: "Pairs", color: "green" })) as typeof space;
  await firefox.switchToEmptySpace(space);
});

afterAll(async () => {
  await firefox?.close();
  server?.close();
});

const create = <T>(details: Record<string, unknown>) =>
  sidebar.evaluate<T>(`browser.bookmarks.create(${JSON.stringify(details)})`);

/** What Firefox's Edit bookmark panel was set up to show, as in pin-two-spaces.firefox.test.ts. */
const panel = () =>
  firefox.runPrivileged<{ title: string | null; removes: string[] | null }>(`(() => {
    const win = Services.wm.getMostRecentWindow("navigator:browser");
    return {
      title: win.document.getElementById("editBookmarkPanelTitle").getAttribute("data-l10n-id"),
      removes: win.StarUI._itemGuids,
    };
  })()`);

it("keeps the pair's marker and the order of its two pages in Firefox's bookmarks", async () => {
  const folder = await create<{ id: string }>({ parentId: space.folderId, title: TITLE });
  const left = await create<{ id: string }>({ parentId: folder.id, title: "Review", url: `${origin}/review` });
  const right = await create<{ id: string }>({ parentId: folder.id, title: "Spec", url: `${origin}/spec` });
  pair = { id: folder.id, left: left.id, right: right.id };

  const [tree] = await sidebar.evaluate<{ title: string; children: { id: string; url: string }[] }[]>(
    `browser.bookmarks.getSubTree(${JSON.stringify(folder.id)})`,
  );
  expect(tree!.title).toBe(TITLE);
  expect(tree!.children.map((child) => [child.id, child.url])).toEqual([
    [left.id, `${origin}/review`],
    [right.id, `${origin}/spec`],
  ]);
});

it("shows the pair as an ordinary folder with two pinned tabs in a version without split pairs", async () => {
  const tree = () =>
    firefox.sendToCore({ type: "pinnedTree" }) as Promise<{
      children: { kind: string; id: string; title: string; children?: { kind: string; id: string }[] }[];
    }>;
  await expect.poll(async () => (await tree()).children.map((node) => node.id)).toEqual([pair.id]);
  const [folder] = (await tree()).children;
  expect(folder).toMatchObject({ kind: "folder", title: TITLE });
  expect(folder!.children!.map((node) => [node.kind, node.id])).toEqual([
    ["entry", pair.left],
    ["entry", pair.right],
  ]);
});

it("opens Edit bookmark on one page's bookmark alone when Cmd+D is pressed on that page", async () => {
  await firefox.openTabIn(`${origin}/spec`, space.containerId);

  await firefox.pressKey("Ctrl+D");

  await expect.poll(panel).toEqual({ title: "bookmarks-edit-bookmark", removes: [pair.right] });
});
