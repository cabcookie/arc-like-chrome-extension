import { afterAll, beforeAll, expect, it } from "vitest";
import { startFirefox, type Firefox } from "./harness";

// A bound tab that navigated while the core was not running (ARC-32): after
// the extension reloads, as on an update while Firefox runs on, the binding
// keeps its tab by id and the entry shows as drifted.
let firefox: Firefox;

beforeAll(async () => {
  firefox = await startFirefox();
});

afterAll(() => firefox?.close());

interface Tab {
  id: number;
  url: string;
}

const pinnedEntry = async () =>
  ((await firefox.sendToCore({ type: "pinnedTree" })) as { children: Record<string, unknown>[] }).children[0];

it("keeps a bound tab that navigated before the extension reloaded, and shows it as drifted", async () => {
  const space = (await firefox.sendToCore({ type: "createSpace", name: "Work", color: "blue" })) as {
    id: string;
    containerId: string;
    folderId: string;
  };
  // The core starts with "Personal"; the test works in its own Space.
  await firefox.sendToCore({ type: "switchSpace", spaceId: space.id });
  const sidebar = await firefox.openSidebarPage();
  const entryUrl = "about:blank";
  const entry = await sidebar.evaluate<{ id: string }>(
    `browser.bookmarks.create({ parentId: ${JSON.stringify(space.folderId)}, title: "Blank", url: ${JSON.stringify(entryUrl)} })`,
  );
  await firefox.sendToCore({ type: "openEntry", entryId: entry.id });
  const [bound] = await sidebar.evaluate<Tab[]>(
    `browser.tabs.query({ cookieStoreId: ${JSON.stringify(space.containerId)} })`,
  );

  // The extension's own pages close when it reloads, and the test profile has
  // no network: the bound tab moves to the same page with a query.
  const away = "about:blank?elsewhere";
  await sidebar.evaluate(`browser.tabs.update(${bound!.id}, { url: ${JSON.stringify(away)} })`);
  await expect.poll(pinnedEntry).toMatchObject({ drifted: true });
  // The core missed the navigation: its stored binding still holds the
  // entry's URL, as when the tab navigates while no core runs.
  await sidebar.evaluate(`browser.storage.local.get("bindings").then(({ bindings }) =>
    browser.storage.local.set({ bindings: { ...bindings, bindings: bindings.bindings.map((b) => ({ ...b, url: ${JSON.stringify(entryUrl)} })) } }))`);

  await firefox.reloadExtension();

  expect(await pinnedEntry()).toMatchObject({
    id: entry.id,
    url: entryUrl,
    open: true,
    drifted: true,
    current: { url: away },
  });
  const after = await firefox.openSidebarPage();
  expect(await after.evaluate<Tab>(`browser.tabs.get(${bound!.id})`)).toMatchObject({ url: away });
  expect(
    await after.evaluate<Tab[]>(`browser.tabs.query({ cookieStoreId: ${JSON.stringify(space.containerId)} })`),
  ).toHaveLength(1);
});
