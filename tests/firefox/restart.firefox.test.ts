import { afterAll, beforeAll, expect, it } from "vitest";
import { startFirefox, type Firefox } from "./harness";

// The harness's reloadExtension() (ARC-83): the tests that check what the
// core does after it starts again prove something only when the background
// script really starts again.
let firefox: Firefox;

beforeAll(async () => {
  firefox = await startFirefox();
});

afterAll(() => firefox?.close());

const backgroundStart = async () => {
  const page = await firefox.openSidebarPage();
  const start = await page.evaluate<number>(
    "browser.runtime.getBackgroundPage().then((background) => background.performance.timeOrigin)",
  );
  await page.close();
  return start;
};

it("starts a new background script", async () => {
  const before = await backgroundStart();

  await firefox.reloadExtension();

  expect(await backgroundStart()).not.toBe(before);
});
