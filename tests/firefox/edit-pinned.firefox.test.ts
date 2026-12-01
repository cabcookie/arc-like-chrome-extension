import { afterAll, beforeAll, expect, it } from "vitest";
import { startFirefox, type Firefox, type Page } from "./harness";

// Editing a pinned tab in a real Firefox (ARC-72, choices 22 and 23 of the
// mock-up approved in ARC-70): the Edit pinned tab card gives an open pinned
// tab a new name and address. Firefox's bookmark changes, the open tab stays
// on its page without reloading, and the pinned tab shows as drifted.
let firefox: Firefox;
let sidebar: Page;

beforeAll(async () => {
  firefox = await startFirefox();
  sidebar = await firefox.openSidebarPage();
});

afterAll(() => firefox?.close());

interface Space {
  id: string;
  containerId: string;
  folderId: string;
}

interface Tab {
  id: number;
  url: string;
}

const pinnedEntry = async () =>
  ((await firefox.sendToCore({ type: "pinnedTree" })) as { children: Record<string, unknown>[] }).children[0];

it("edits an open pinned tab's address, which leaves the tab on its page, drifted, without a reload", async () => {
  const space = (await firefox.sendToCore({ type: "createSpace", name: "Edit", color: "blue" })) as Space;
  await firefox.switchToEmptySpace(space);
  // The test profile has no network: the pinned tab shows about:blank.
  const entry = await sidebar.evaluate<{ id: string }>(
    `browser.bookmarks.create({ parentId: ${JSON.stringify(space.folderId)}, title: "Blank", url: "about:blank" })`,
  );
  await firefox.sendToCore({ type: "openEntry", entryId: entry.id });
  const [bound] = await sidebar.evaluate<Tab[]>(
    `browser.tabs.query({ cookieStoreId: ${JSON.stringify(space.containerId)} })`,
  );
  await expect.poll(() => sidebar.evaluate(`document.querySelectorAll("[data-id='${entry.id}']").length`)).toBe(1);

  // Counts every load the tab starts from here on.
  await sidebar.evaluate(`(() => {
    window.loads = 0;
    window.loadLog = [];
    browser.tabs.onUpdated.addListener((id, change, tab) => {
      window.loadLog.push([id, Date.now(), JSON.stringify(change), tab.url, tab.status]);
      if (id === ${bound!.id} && change.status === "loading") window.loads++;
    });
    return true;
  })()`);

  await sidebar.evaluate(`(async () => {
    const drawn = () => new Promise((done) => setTimeout(done, 50));
    const row = document.querySelector("[data-id='${entry.id}'] > .row");
    row.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: 20, clientY: 40 }));
    await drawn();
    [...document.querySelectorAll("[role=menuitem]")].find((i) => i.firstChild.textContent === "Edit pinned tab…").click();
    await drawn();
    const name = document.querySelector("[role=dialog] input[aria-label='Name']");
    name.value = "Calendar";
    const address = document.querySelector("[role=dialog] input[aria-label='Address']");
    address.value = "calendar.example.org/week";
    address.dispatchEvent(new Event("input", { bubbles: true }));
    await drawn();
    [...document.querySelectorAll("[role=dialog] button")].find((b) => b.textContent === "Save").click();
    await drawn();
    return true;
  })()`);

  await expect
    .poll(() => sidebar.evaluate(`browser.bookmarks.get(${JSON.stringify(entry.id)})`))
    .toEqual([expect.objectContaining({ id: entry.id, title: "Calendar", url: "https://calendar.example.org/week" })]);
  await expect.poll(pinnedEntry).toMatchObject({
    id: entry.id,
    title: "Calendar",
    url: "https://calendar.example.org/week",
    open: true,
    drifted: true,
    current: { url: "about:blank" },
  });
  expect(await sidebar.evaluate<Tab>(`browser.tabs.get(${bound!.id})`)).toMatchObject({ url: "about:blank" });
  console.log("DIAG", bound!.id, JSON.stringify(await sidebar.evaluate(`window.loadLog`)), JSON.stringify(await sidebar.evaluate(`browser.tabs.query({}).then((t) => t.map((x) => [x.id, x.url, x.cookieStoreId, x.status]))`)));
  expect(await sidebar.evaluate(`window.loads`)).toBe(0);
  await expect
    .poll(() => sidebar.evaluate(`document.querySelectorAll("[data-id='${entry.id}'] button[title='Back to the pinned page']").length`))
    .toBe(1);
});
