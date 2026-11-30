import { afterAll, beforeAll, expect, it } from "vitest";
import { startFirefox, type Firefox } from "./harness";

// The harness's first proof (ARC-3): the built extension, installed in a
// headless Firefox, serves its sidebar page.
let firefox: Firefox;

beforeAll(async () => {
  firefox = await startFirefox();
});

afterAll(() => firefox?.close());

it("shows the extension's name on the sidebar page", async () => {
  const sidebar = await firefox.openSidebarPage();
  expect(await sidebar.evaluate("document.querySelector('h1')?.textContent")).toBe(
    "Browse-like-with-Arc",
  );
});
