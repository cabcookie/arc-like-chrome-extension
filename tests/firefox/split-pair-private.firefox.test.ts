import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, expect, it } from "vitest";
import { startFirefox, type Firefox } from "./harness";

// ARC-85 in a private window: even with the flag on and the extension
// allowed in private windows, Option+click there is Firefox's own and the
// page's. The click watch leaves it alone and no split pair opens, so the
// private window's link never reaches a Space's container.
let firefox: Firefox;
let server: Server;
let origin: string;

beforeAll(async () => {
  server = createServer((_request, response) => {
    response.setHeader("Content-Type", "text/html");
    response.end(
      `<!doctype html><html><body><a id="link" href="/linked" style="font-size: 40px">Linked page</a>` +
        `<script>window.seen = []; document.addEventListener("click", (e) => window.seen.push(e.defaultPrevented));</script>` +
        `</body></html>`,
    );
  });
  await new Promise<void>((listening) => server.listen(0, "127.0.0.1", listening));
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  firefox = await startFirefox();
  await firefox.allowPrivateWindows();
  await firefox.sendToCore({ type: "setExperimental", on: true });
});

afterAll(async () => {
  await firefox?.close();
  server?.close();
});

it("leaves Option+click in a private window to the page and Firefox, and opens no split pair", async () => {
  const page = await firefox.openPrivateWindow(`${origin}/private`);
  const sidebar = await firefox.openSidebarPage();
  const before = await sidebar.evaluate<number>("browser.windows.getAll().then((all) => all.length)");

  await page.click("#link", { alt: true });
  await new Promise((resolve) => setTimeout(resolve, 1000));

  expect(await page.evaluate("window.seen")).toEqual([false]);
  expect(await page.evaluate("location.pathname")).toBe("/private");
  expect(await sidebar.evaluate<number>("browser.windows.getAll().then((all) => all.length)")).toBe(before);
});
