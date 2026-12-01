import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, expect, it } from "vitest";
import { startFirefox, type Firefox } from "./harness";

// ARC-101 in a real Firefox: a page that sets its favicon only after it
// finished loading is recorded first without an icon, and its row gets the
// icon once the tab shows it. The page comes from a local server, so the test
// makes no outside call.
let firefox: Firefox;
let server: Server;

/** A 1 × 1 PNG. */
const ICON =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";

beforeAll(async () => {
  server = createServer((request, response) => {
    if (request.url !== "/late") {
      response.statusCode = 404;
      response.end();
      return;
    }
    response.setHeader("content-type", "text/html");
    response.end(
      `<!doctype html><title>Late icon</title><p>Hello</p><script>
        addEventListener("load", () => setTimeout(() => {
          const link = document.createElement("link");
          link.rel = "icon";
          link.href = ${JSON.stringify(ICON)};
          document.head.append(link);
        }, 1500));
      </script>`,
    );
  });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  firefox = await startFirefox();
});

afterAll(async () => {
  await firefox?.close();
  server?.close();
});

it("gives a visited page the favicon its tab shows after the page finished loading", async () => {
  await firefox.sendToCore({ type: "setExperimental", on: true });
  const work = (await firefox.sendToCore({
    type: "createSpace",
    name: "Work",
    color: "blue",
  })) as {
    id: string;
    containerId: string;
  };
  await firefox.switchToEmptySpace(work);
  const sidebar = await firefox.openSidebarPage();
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/late`;
  const key = `visited:${work.id}`;
  const stored = async () =>
    (
      await sidebar.evaluate<
        Record<string, { pages: unknown[][]; icons?: string[] }>
      >(`browser.storage.local.get(${JSON.stringify(key)})`)
    )[key];

  await sidebar.evaluate(
    `browser.tabs.create({ url: ${JSON.stringify(url)}, cookieStoreId: ${JSON.stringify(work.containerId)} })`,
  );

  await expect
    .poll(stored)
    .toEqual({ version: 1, pages: [[url, "Late icon", expect.any(Number)]] });
  await expect
    .poll(stored, { timeout: 10_000 })
    .toEqual({
      version: 1,
      pages: [[url, "Late icon", expect.any(Number), 0]],
      icons: [expect.stringMatching(/^data:image\/png;base64,/)],
    });
});
