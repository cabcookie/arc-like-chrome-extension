import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, expect, it } from "vitest";
import { startFirefox, type Firefox, type Page } from "./harness";

// ARC-85 in a real Firefox: with the flag "split-pairs" on, Option+click on a
// link opens it in a second window in the same Space's container and the page
// stays; with the flag off, the extension does nothing and the click is
// Firefox's own, which follows no link.
let firefox: Firefox;
let sidebar: Page;
let server: Server;
let origin: string;
let containerId: string;

beforeAll(async () => {
  server = createServer((request, response) => {
    response.setHeader("Content-Type", "text/html");
    response.end(
      `<!doctype html><html><head><title>${request.url}</title></head>` +
        `<body><a id="link" href="/linked" style="font-size: 40px">Linked page</a></body></html>`,
    );
  });
  await new Promise<void>((listening) => server.listen(0, "127.0.0.1", listening));
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  firefox = await startFirefox();
  sidebar = await firefox.openSidebarPage();
  const space = (await firefox.sendToCore({ type: "createSpace", name: "Split", color: "green" })) as {
    id: string;
    containerId: string;
  };
  await firefox.switchToEmptySpace(space);
  containerId = space.containerId;
});

afterAll(async () => {
  await firefox?.close();
  server?.close();
});

/** Every window with the URLs and containers of its tabs. */
const windows = () =>
  sidebar.evaluate<{ id: number; tabs: { url: string; cookieStoreId: string }[] }[]>(
    `browser.windows.getAll({ populate: true }).then((all) => all.map((w) => ({
      id: w.id,
      tabs: w.tabs.map((t) => ({ url: t.url, cookieStoreId: t.cookieStoreId })),
    })))`,
  );

it("leaves Option+click to Firefox while the flag is off", async () => {
  const page = await firefox.openTabIn(`${origin}/off`, containerId);
  const before = (await windows()).length;

  await page.click("#link", { alt: true });
  await new Promise((resolve) => setTimeout(resolve, 1000));

  expect(await page.evaluate("location.pathname")).toBe("/off");
  expect(await windows()).toHaveLength(before);
  await page.close();
});

it("opens an Option+clicked link in a second window in the Space's container while the flag is on", async () => {
  await firefox.sendToCore({ type: "setExperimental", on: true });
  const page = await firefox.openTabIn(`${origin}/on`, containerId);
  const before = (await windows()).length;

  await page.click("#link", { alt: true });

  await expect
    .poll(async () => (await windows()).flatMap((w) => w.tabs).filter((t) => t.url === `${origin}/linked`))
    .toEqual([{ url: `${origin}/linked`, cookieStoreId: containerId }]);
  expect(await windows()).toHaveLength(before + 1);
  expect(await page.evaluate("location.pathname")).toBe("/on");
});

it("keeps the pair when Firefox suspends the background script and starts it again", async () => {
  await firefox.sendToCore({ type: "setExperimental", on: true });
  const page = await firefox.openTabIn(`${origin}/suspend`, containerId);
  const linked = async () => (await windows()).flatMap((w) => w.tabs).filter((t) => t.url === `${origin}/linked`).length;
  const before = await linked();
  await page.click("#link", { alt: true });
  await expect.poll(linked).toBe(before + 1);
  const paired = (await windows()).map((w) => w.id);

  await firefox.suspendBackground();
  await page.click("#link", { alt: true });

  // The link opens in the pair's other window: no new window.
  await expect.poll(linked).toBe(before + 2);
  expect((await windows()).map((w) => w.id)).toEqual(paired);
});
