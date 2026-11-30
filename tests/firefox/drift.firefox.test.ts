import { afterAll, beforeAll, expect, it } from "vitest";
import { extensionUrl, startFirefox, type Firefox, type Page } from "./harness";

// Drift in a real Firefox (ARC-28): a bound tab that navigates away shows its
// entry as drifted, and taking it back clears the drift.
let firefox: Firefox;
let sidebar: Page;

beforeAll(async () => {
  firefox = await startFirefox();
  sidebar = await firefox.openSidebarPage();
});

afterAll(() => firefox?.close());

interface Tab {
  id: number;
  url: string;
}

const pinnedEntry = async () =>
  ((await firefox.sendToCore({ type: "pinnedTree" })) as { children: Record<string, unknown>[] }).children[0];

it("shows a bound tab that navigated away as drifted, and takes it back", async () => {
  const space = (await firefox.sendToCore({ type: "createSpace", name: "Work", color: "blue" })) as {
    id: string;
    containerId: string;
    folderId: string;
  };
  // The core starts with "Personal"; the test works in its own Space.
  await firefox.sendToCore({ type: "switchSpace", spaceId: space.id });
  const entryUrl = "about:blank";
  const entry = await sidebar.evaluate<{ id: string }>(
    `browser.bookmarks.create({ parentId: ${JSON.stringify(space.folderId)}, title: "Blank", url: ${JSON.stringify(entryUrl)} })`,
  );
  await firefox.sendToCore({ type: "openEntry", entryId: entry.id });
  const [bound] = await sidebar.evaluate<Tab[]>(
    `browser.tabs.query({ cookieStoreId: ${JSON.stringify(space.containerId)} })`,
  );

  // Firefox lets an extension navigate a tab to its own pages, not to data:
  // URLs, and the test profile has no network: the sidebar page is elsewhere.
  const away = extensionUrl("sidepanel.html");
  await sidebar.evaluate(`browser.tabs.update(${bound!.id}, { url: ${JSON.stringify(away)} })`);

  await expect.poll(pinnedEntry).toMatchObject({
    id: entry.id,
    url: entryUrl,
    open: true,
    drifted: true,
    current: { title: "Browse-like-with-Arc", url: away },
  });

  await firefox.sendToCore({ type: "takeBackEntry", entryId: entry.id });

  expect(await pinnedEntry()).toMatchObject({ id: entry.id, open: true, drifted: false });
  await expect
    .poll(() => sidebar.evaluate<Tab>(`browser.tabs.get(${bound!.id})`))
    .toMatchObject({ url: entryUrl });
  expect(await sidebar.evaluate(`browser.bookmarks.get(${JSON.stringify(entry.id)})`)).toEqual([
    expect.objectContaining({ id: entry.id, title: "Blank", url: entryUrl }),
  ]);
  expect(await sidebar.evaluate<Tab[]>(`browser.tabs.query({ cookieStoreId: ${JSON.stringify(space.containerId)} })`)).toHaveLength(1);
});
