import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, expect, it } from "vitest";
import { extensionUrl, startFirefox, type Firefox, type Page } from "./harness";

// Temporary tabs and adoption in a real Firefox (ARC-21): a tab that opens in
// Firefox's default container is reopened in the active Space's container,
// unless the options page turned that off (ARC-60).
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
  await firefox.switchToEmptySpace(space);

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

it("adopts a new tab on Firefox's new tab page into the active Space, as one new tab there", async () => {
  const space = (await firefox.sendToCore({ type: "createSpace", name: "New tabs", color: "green" })) as {
    id: string;
    containerId: string;
  };
  await firefox.sendToCore({ type: "switchSpace", spaceId: space.id });
  // Switching into the empty Space opened a tab there (ARC-39); only tabs that
  // come after it count.
  const before = new Set(
    (await sidebar.evaluate<FirefoxTab[]>("browser.tabs.query({})")).map((tab) => tab.id),
  );

  // Opens a tab as Cmd+T does, in the default container, and measures how long
  // the original lives: the time the user has to type into it before the swap.
  const { original, swapMs } = await sidebar.evaluate<{ original: FirefoxTab; swapMs: number }>(`(async () => {
    const started = performance.now();
    let originalId;
    const removed = new Promise((done) => {
      browser.tabs.onRemoved.addListener((tabId) => { if (tabId === originalId) done(); });
      setTimeout(done, 5000);
    });
    const original = await browser.tabs.create({});
    originalId = original.id;
    await removed;
    return { original, swapMs: performance.now() - started };
  })()`);
  expect(original.cookieStoreId).toBe("firefox-default");
  console.info(`ARC-43: the new tab was swapped ${Math.round(swapMs)} ms after it opened`);

  const tabs = await eventually(async () => {
    const all = await sidebar.evaluate<FirefoxTab[]>("browser.tabs.query({})");
    const inSpace = all.filter((tab) => tab.cookieStoreId === space.containerId && !before.has(tab.id));
    const inDefault = all.filter((tab) => tab.cookieStoreId === "firefox-default" && tab.id === original.id);
    // The new tab shows about:blank for a moment before the new tab page,
    // which is the extension's own since ARC-95.
    const done = inSpace.length === 1 && inDefault.length === 0 && inSpace[0]!.url === extensionUrl("newtab.html");
    return done ? inSpace : undefined;
  });

  expect(tabs).toEqual([expect.objectContaining({ url: extensionUrl("newtab.html"), active: true })]);
  expect(await firefox.sendToCore({ type: "temporaryTabs" })).toContainEqual(
    expect.objectContaining({ id: tabs![0]!.id }),
  );
});

it("leaves a tab outside every Space once the options page turned adoption off", async () => {
  const space = (await firefox.sendToCore({ type: "createSpace", name: "Off", color: "red" })) as {
    id: string;
    containerId: string;
  };
  await firefox.switchToEmptySpace(space);
  const options = await firefox.openTab(extensionUrl("options.html"));
  const ready = await eventually(() =>
    options.evaluate<true | undefined>(
      "document.querySelector('input[type=checkbox]')?.disabled === false || undefined",
    ),
  );
  expect(ready).toBe(true);
  expect(await options.evaluate("document.querySelector('input[type=checkbox]').checked")).toBe(true);

  await options.evaluate("document.querySelector('input[type=checkbox]').click()");
  expect(
    await eventually(async () => {
      const { on } = (await firefox.sendToCore({ type: "adoptionSetting" })) as { on: boolean };
      return on ? undefined : true;
    }),
  ).toBe(true);
  const url = `${pageUrl}?off`;
  const original = await sidebar.evaluate<FirefoxTab>(`browser.tabs.create({ url: ${JSON.stringify(url)} })`);
  // Adoption swaps a tab within a few hundred milliseconds (ARC-43); give it a second.
  await new Promise((done) => setTimeout(done, 1000));

  const all = await sidebar.evaluate<FirefoxTab[]>("browser.tabs.query({})");
  expect(all.filter((tab) => tab.url === url)).toEqual([
    expect.objectContaining({ id: original.id, cookieStoreId: "firefox-default" }),
  ]);
  expect(await firefox.sendToCore({ type: "temporaryTabs" })).not.toContainEqual(
    expect.objectContaining({ id: original.id }),
  );
  await options.close();
});
