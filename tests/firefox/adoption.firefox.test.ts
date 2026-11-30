import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, expect, it } from "vitest";
import { startFirefox, type Firefox, type Page } from "./harness";

// Temporary tabs and adoption in a real Firefox (ARC-21): a tab that opens in
// Firefox's default container is reopened in the active Space's container.
let firefox: Firefox;
let sidebar: Page;
let server: Server;
let pageUrl: string;

beforeAll(async () => {
  server = createServer((_request, response) => {
    response.setHeader("Content-Type", "text/html");
    response.end("<!doctype html><title>Adopted page</title><p>Hello</p>");
  });
  await new Promise<void>((listening) => server.listen(0, "127.0.0.1", listening));
  pageUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/page`;
  firefox = await startFirefox();
  sidebar = await firefox.openSidebarPage();
});

afterAll(async () => {
  await firefox?.close();
  server?.close();
});

interface FirefoxTab {
  id: number;
  url: string;
  title: string;
  cookieStoreId: string;
}

/** Polls until the check returns a value, for up to five seconds. */
async function eventually<T>(check: () => Promise<T | undefined>): Promise<T | undefined> {
  for (let attempt = 0; attempt < 50; attempt++) {
    const value = await check();
    if (value !== undefined) return value;
    await new Promise((done) => setTimeout(done, 100));
  }
  return undefined;
}

it("adopts a tab that opens in the default container into the active Space, and lists it", async () => {
  const space = (await firefox.sendToCore({ type: "createSpace", name: "Work", color: "blue" })) as {
    id: string;
    containerId: string;
  };
  // The core starts with "Personal"; the test works in its own Space.
  await firefox.sendToCore({ type: "switchSpace", spaceId: space.id });

  const original = await sidebar.evaluate<FirefoxTab>(
    `browser.tabs.create({ url: ${JSON.stringify(pageUrl)} })`,
  );
  expect(original.cookieStoreId).toBe("firefox-default");

  const tabs = await eventually(async () => {
    // A match pattern cannot name a port, so the tabs are filtered here.
    const all = await sidebar.evaluate<FirefoxTab[]>("browser.tabs.query({})");
    const found = all.filter((tab) => tab.url === pageUrl);
    const done = found.length === 1 && found[0]!.cookieStoreId === space.containerId;
    return done && found[0]!.title === "Adopted page" ? found : undefined;
  });

  expect(tabs).toEqual([expect.objectContaining({ cookieStoreId: space.containerId })]);
  expect(tabs![0]!.id).not.toBe(original.id);
  expect(await firefox.sendToCore({ type: "temporaryTabs" })).toEqual([
    expect.objectContaining({ id: tabs![0]!.id, url: pageUrl, title: "Adopted page" }),
  ]);
});
