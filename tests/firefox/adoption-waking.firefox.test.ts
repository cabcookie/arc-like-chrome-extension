import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, expect, it } from "vitest";
import { startFirefox, type Firefox } from "./harness";

// ARC-108: a tab that opens in Firefox's default container while the
// background script is suspended wakes it, and is adopted into the active
// Space as one that opens while it runs. Firefox starts with a short idle
// timeout, so it suspends the background script within seconds.
let firefox: Firefox;
let server: Server;
let pageUrl: string;

beforeAll(async () => {
  server = createServer((_request, response) => {
    response.setHeader("Content-Type", "text/html");
    response.end("<!doctype html><title>Woken page</title><p>Hello</p>");
  });
  await new Promise<void>((listening) => server.listen(0, "127.0.0.1", listening));
  pageUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/page`;
  firefox = await startFirefox({ preferences: { "extensions.background.idle.timeout": 1000 } });
});

afterAll(async () => {
  await firefox?.close();
  server?.close();
});

it("adopts a tab that opens in the default container while the background script is suspended", async () => {
  const work = (await firefox.sendToCore({ type: "createSpace", name: "Work", color: "blue" })) as {
    id: string;
    containerId: string;
  };
  await firefox.switchToEmptySpace(work);
  await firefox.waitForSuspend();

  // Opened from the browser itself, as a link from another app is, so no extension page wakes the background script first.
  await firefox.runPrivileged(`(() => {
    const win = Services.wm.getMostRecentWindow("navigator:browser");
    win.gBrowser.addTab(${JSON.stringify(pageUrl)}, {
      userContextId: 0,
      triggeringPrincipal: Services.scriptSecurityManager.getSystemPrincipal(),
    });
    return true;
  })()`);
  // Only the tab's events can wake it: no extension page is open.
  await expect.poll(() => firefox.backgroundState()).toBe("running");

  const sidebar = await firefox.openSidebarPage();
  const containersOfPage = () =>
    sidebar
      .evaluate<{ url: string; cookieStoreId: string }[]>("browser.tabs.query({})")
      .then((tabs) => tabs.filter((tab) => tab.url === pageUrl).map((tab) => tab.cookieStoreId));
  await expect.poll(containersOfPage).toEqual([work.containerId]);
});
