import { afterAll, beforeAll, expect, it } from "vitest";
import { extensionUrl, startFirefox, type Firefox, type Page } from "./harness";

// ARC-41: the guided setup page, opened after install and from the options page.
let firefox: Firefox;

beforeAll(async () => {
  firefox = await startFirefox();
});

afterAll(() => firefox?.close());

const text = (page: Page, selector: string) =>
  page.evaluate<string | null>(`document.querySelector(${JSON.stringify(selector)})?.textContent.trim() ?? null`);

const buttons = (page: Page) =>
  page.evaluate<string[]>("[...document.querySelectorAll('button')].map((b) => b.textContent.trim())");

it("opens the setup page in a tab after install", async () => {
  const sidebar = await firefox.openSidebarPage();
  const url = extensionUrl("setup.html");
  let open = 0;
  for (let tries = 0; tries < 50 && open === 0; tries++) {
    open = await sidebar.evaluate<number>(`browser.tabs.query({ url: ${JSON.stringify(url)} }).then((t) => t.length)`);
    if (open === 0) await new Promise((resolve) => setTimeout(resolve, 100));
  }
  expect(open).toBe(1);
  await sidebar.close();
});

it("links the options page to the setup page", async () => {
  const options = await firefox.openTab(extensionUrl("options.html"));
  const link = await options.evaluate<{ text: string; href: string } | null>(
    "(([a]) => a ? { text: a.textContent.trim(), href: a.href } : null)([...document.querySelectorAll('a')].filter((a) => a.textContent.includes('setup')))",
  );
  expect(link).toEqual({ text: "Open the setup guide", href: extensionUrl("setup.html") });
  await options.close();
});

it("shows step 1 with a picture, Next and Skip setup", async () => {
  const setup = await firefox.openTab(extensionUrl("setup.html"));
  expect(await text(setup, "h2")).toBe("Turn on vertical tabs");
  expect(await text(setup, "[data-step-count]")).toBe("Step 1 of 6");
  expect(await setup.evaluate("document.querySelectorAll('figure svg').length")).toBe(1);
  expect(await buttons(setup)).toEqual(["Next", "Skip setup"]);
  await setup.close();
});

it("goes to the next step with Next, and ends with Skip setup", async () => {
  const setup = await firefox.openTab(extensionUrl("setup.html"));
  await setup.evaluate("(document.querySelector('[data-action=next]').click(), true)");
  expect(await text(setup, "h2")).toBe("Collapse Firefox's tab list");
  expect(await buttons(setup)).toContain("Skip setup");

  await setup.evaluate("(document.querySelector('[data-action=skip]').click(), true)");
  expect(await text(setup, "h2")).toBe("Setup skipped");
  expect(await buttons(setup)).toEqual([]);
  await setup.close();
});
