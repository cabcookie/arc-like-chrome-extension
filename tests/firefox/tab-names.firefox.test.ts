import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, expect, it } from "vitest";
import { startFirefox, type Firefox, type Page } from "./harness";

// ARC-76 in a real Firefox: a bound tab on its pinned page shows its entry's
// name in the tab's label, which the Ctrl+Tab panel and the window title also
// show (docs/spikes/tab-titles.md), and gives the page its own title back on
// a drift. The test pages stand in for sites that change their titles.
let firefox: Firefox;
let sidebar: Page;
let server: Server;
let origin: string;

/** Each test page by path: its body script, after `<title>Claude Code</title>`. */
const PAGES: Record<string, string> = {
  "/chat": "",
  "/other": "",
  // Sets its title every 100 ms, as a chat app counting unread messages does.
  "/changing": "let n = 0; setInterval(() => { document.title = `(${++n}) Claude Code`; }, 100);",
  // Resets its own title whenever anything else changes it.
  "/fights": `new MutationObserver(() => { if (document.title !== "Claude Code") document.title = "Claude Code"; })
    .observe(document.head, { subtree: true, childList: true, characterData: true });`,
};

beforeAll(async () => {
  server = createServer((request, response) => {
    const script = PAGES[new URL(request.url ?? "/", "http://x").pathname] ?? "";
    response.setHeader("Content-Type", "text/html");
    response.end(`<!doctype html><html><head><title>Claude Code</title></head><body><script>${script}</script></body></html>`);
  });
  await new Promise<void>((listening) => server.listen(0, "127.0.0.1", listening));
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  firefox = await startFirefox();
  sidebar = await firefox.openSidebarPage();
});

afterAll(async () => {
  await firefox?.close();
  server?.close();
});

/** The labels of every tab in the browser window, as the tab strip and the Ctrl+Tab panel show them. */
const labels = () =>
  firefox.runPrivileged<string[]>(
    `[...Services.wm.getMostRecentWindow("navigator:browser").gBrowser.tabs].map((tab) => tab.label)`,
  );

/** Pins the URL under the name in a Space of its own, opens it, and returns its entry and bound tab. */
async function openPinned(space: string, name: string, url: string) {
  const created = (await firefox.sendToCore({ type: "createSpace", name: space, color: "blue" })) as {
    id: string;
    containerId: string;
    folderId: string;
  };
  await firefox.switchToEmptySpace(created);
  const entry = await sidebar.evaluate<{ id: string }>(
    `browser.bookmarks.create({ parentId: ${JSON.stringify(created.folderId)}, title: ${JSON.stringify(name)}, url: ${JSON.stringify(url)} })`,
  );
  await firefox.sendToCore({ type: "openEntry", entryId: entry.id });
  const [tab] = await sidebar.evaluate<{ id: number }[]>(
    `browser.tabs.query({ cookieStoreId: ${JSON.stringify(created.containerId)} })`,
  );
  return { entryId: entry.id, tabId: tab!.id };
}

/** The bound tab's title, as Firefox reports it to extensions. */
const titleOf = (tabId: number) => sidebar.evaluate<string>(`browser.tabs.get(${tabId}).then((tab) => tab.title)`);

/** Runs a script in the tab's page itself, as the page's own code would. */
const inPage = (tabId: number, code: string) =>
  sidebar.evaluate(
    `browser.scripting.executeScript({ target: { tabId: ${tabId} }, func: (code) => window.wrappedJSObject.eval(code), args: [${JSON.stringify(code)}] })`,
  );

it("shows the entry's name in the tab's label once the page has loaded", async () => {
  const { tabId } = await openPinned("Label", "ARC-76 session", `${origin}/chat`);

  await expect.poll(labels, { timeout: 5000 }).toContain("ARC-76 session");
  expect(await titleOf(tabId)).toBe("ARC-76 session");
});

it("keeps the name on a page that keeps changing its title", async () => {
  const { tabId } = await openPinned("Changing", "Busy session", `${origin}/changing`);
  await expect.poll(() => titleOf(tabId), { timeout: 5000 }).toBe("Busy session");

  // The page sets its title ten times in this second.
  await new Promise((done) => setTimeout(done, 1000));

  expect(await titleOf(tabId)).toBe("Busy session");
  expect(await inPage(tabId, "document.title")).toEqual([expect.objectContaining({ result: "Busy session" })]);
});

it("gives a page that fights back its own title: the guard stops the script", async () => {
  const { tabId } = await openPinned("Fights", "Fighting session", `${origin}/fights`);
  await expect.poll(() => titleOf(tabId), { timeout: 5000 }).toBe("Claude Code");

  await new Promise((done) => setTimeout(done, 500));

  expect(await titleOf(tabId)).toBe("Claude Code");
  // The script ran, and stopped: it keeps its state in the extension's own
  // isolated world, which the page cannot see.
  expect(
    await sidebar.evaluate(
      `browser.scripting.executeScript({ target: { tabId: ${tabId} }, func: () => window.__browseLikeWithArcTitle?.gaveUp })`,
    ),
  ).toEqual([expect.objectContaining({ result: true })]);
  // The page still answers: neither side keeps setting the title.
  expect(await inPage(tabId, "document.title")).toEqual([expect.objectContaining({ result: "Claude Code" })]);
});

it("gives the page its own title back on a drift by history.pushState, and shows the name again on the way back", async () => {
  const { tabId } = await openPinned("Push", "Pushed session", `${origin}/chat`);
  await expect.poll(() => titleOf(tabId), { timeout: 5000 }).toBe("Pushed session");

  await inPage(tabId, `history.pushState(null, "", "/other")`);

  await expect.poll(() => titleOf(tabId), { timeout: 1000 }).toBe("Claude Code");
  expect(await labels()).not.toContain("Pushed session");

  await inPage(tabId, `history.pushState(null, "", "/chat")`);

  await expect.poll(() => titleOf(tabId), { timeout: 1000 }).toBe("Pushed session");
});

it("shows a new page's own title on a drift by a new load", async () => {
  const { tabId } = await openPinned("Load", "Loaded session", `${origin}/chat`);
  await expect.poll(() => titleOf(tabId), { timeout: 5000 }).toBe("Loaded session");

  await sidebar.evaluate(`browser.tabs.update(${tabId}, { url: ${JSON.stringify(`${origin}/other`)} })`);

  await expect.poll(() => titleOf(tabId), { timeout: 5000 }).toBe("Claude Code");
  const entry = (
    (await firefox.sendToCore({ type: "pinnedTree" })) as { children: Record<string, unknown>[] }
  ).children[0];
  expect(entry).toMatchObject({ drifted: true, current: { title: "Claude Code" } });
});

it("gives the page its own title back when the entry is unpinned", async () => {
  const { entryId, tabId } = await openPinned("Unpin", "Unpinned session", `${origin}/chat`);
  await expect.poll(() => titleOf(tabId), { timeout: 5000 }).toBe("Unpinned session");

  await sidebar.evaluate(`browser.bookmarks.remove(${JSON.stringify(entryId)})`);

  await expect.poll(() => titleOf(tabId), { timeout: 2000 }).toBe("Claude Code");
});

it("leaves an about: page alone, and nothing breaks", async () => {
  const { tabId } = await openPinned("About", "Blank entry", "about:blank");
  await new Promise((done) => setTimeout(done, 500));

  expect(await titleOf(tabId)).not.toBe("Blank entry");
  expect(await labels()).not.toContain("Blank entry");
  expect(await firefox.sendToCore({ type: "getState" })).toEqual({ name: "Browse-like-with-Arc" });
});

// Last in this file: the reload closes the extension's pages, the sidebar page included.
it("gives the page its own title back on a drift after the extension reloaded (ARC-77)", async () => {
  const { tabId } = await openPinned("Reload", "Reloaded session", `${origin}/chat`);
  await expect.poll(() => titleOf(tabId), { timeout: 5000 }).toBe("Reloaded session");

  await firefox.reloadExtension();
  sidebar = await firefox.openSidebarPage();
  expect(await titleOf(tabId)).toBe("Reloaded session");

  await inPage(tabId, `history.pushState(null, "", "/other")`);

  await expect.poll(() => titleOf(tabId), { timeout: 2000 }).toBe("Claude Code");
});
