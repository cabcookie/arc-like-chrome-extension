import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, expect, it } from "vitest";
import { startFirefox, type Firefox } from "./harness";

// Requirement 10 (ARC-79): the core keeps each Space's list of visited pages
// from the tabs it sees. A page a real tab in a Space's container loads is
// found by the command bar's search once its tab is closed, and only in that
// Space. Pages are recorded only while the experimental command bar is on.
// The pages come from a local server, so the test makes no outside call.
let firefox: Firefox;
let server: Server;

beforeAll(async () => {
  server = createServer((request, response) => {
    response.setHeader("content-type", "text/html");
    response.end(`<title>Visited ${request.url?.slice(1)}</title><p>Hello</p>`);
  });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  firefox = await startFirefox();
});

afterAll(async () => {
  await firefox?.close();
  server?.close();
});

const origin = () => `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

type Space = { id: string; containerId: string };

it("records a page a tab in the Space's container loaded, and finds it in that Space only", async () => {
  await firefox.sendToCore({ type: "setExperimental", on: true });
  const work = (await firefox.sendToCore({ type: "createSpace", name: "Work", color: "blue" })) as Space;
  const home = (await firefox.sendToCore({ type: "createSpace", name: "Home", color: "green" })) as Space;
  await firefox.switchToEmptySpace(work);
  const sidebar = await firefox.openSidebarPage();
  const url = `${origin()}/quarterly`;
  const tab = await sidebar.evaluate<{ id: number }>(
    `browser.tabs.create({ url: ${JSON.stringify(url)}, cookieStoreId: ${JSON.stringify(work.containerId)} })`,
  );
  const search = () => firefox.sendToCore({ type: "searchSpace", query: "quarterly" });
  await expect.poll(search).toEqual([{ kind: "tab", tabId: tab.id, title: "Visited quarterly", url, opens: "focusTab" }]);

  await sidebar.evaluate(`browser.tabs.remove(${tab.id})`);

  await expect.poll(search).toEqual([{ kind: "page", title: "Visited quarterly", url, opens: "openPage" }]);
  await firefox.switchToEmptySpace(home);
  await expect(search()).resolves.toEqual([]);
  const stored = await sidebar.evaluate<Record<string, { pages: unknown[] }>>(
    `browser.storage.local.get(${JSON.stringify(`visited:${work.id}`)})`,
  );
  expect(stored[`visited:${work.id}`]?.pages).toEqual([[url, "Visited quarterly", expect.any(Number)]]);
});
