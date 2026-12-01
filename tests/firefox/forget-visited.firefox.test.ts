import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, expect, it } from "vitest";
import { extensionUrl, startFirefox, type Firefox, type Page } from "./harness";

// ARC-97 in a real Firefox: the options page's Forget visited pages is grey
// while every Space's list is empty, can be clicked once a tab in a Space has
// loaded a page, and turns grey again after the click. The page comes from a
// local server, so the test makes no outside call.
let firefox: Firefox;
let server: Server;
let options: Page;

beforeAll(async () => {
  server = createServer((_request, response) => {
    response.setHeader("content-type", "text/html");
    response.end("<title>Visited</title><p>Hello</p>");
  });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  firefox = await startFirefox();
  await firefox.sendToCore({ type: "setExperimental", on: true });
  options = await firefox.openTab(extensionUrl("options.html"));
});

afterAll(async () => {
  await firefox?.close();
  server?.close();
});

const BUTTON = "document.querySelector('button[data-forget-visited]')";
const disabled = () => options.evaluate<boolean>(`${BUTTON}.disabled`);

it("is grey while every list is empty, can be clicked once a page is visited, and turns grey after the click", async () => {
  await expect.poll(() => options.evaluate(`${BUTTON}.closest('[hidden]') === null`)).toBe(true);
  await expect(firefox.sendToCore({ type: "visitedPagesHeld" })).resolves.toEqual({ held: false });
  expect(await disabled()).toBe(true);

  const work = (await firefox.sendToCore({ type: "createSpace", name: "Work", color: "blue" })) as {
    containerId: string;
  };
  const visited = await firefox.openTabIn(`http://127.0.0.1:${(server.address() as AddressInfo).port}/a`, work.containerId);
  await visited.close();

  await expect.poll(disabled).toBe(false);

  await options.evaluate(`${BUTTON}.click()`);

  expect(await disabled()).toBe(true);
  await expect.poll(() => firefox.sendToCore({ type: "visitedPagesHeld" })).toEqual({ held: false });
  expect(await disabled()).toBe(true);
});
