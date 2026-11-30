import { afterAll, beforeAll, expect, it } from "vitest";
import { startFirefox, type Firefox, type Page } from "./harness";

// Recent-use switching in a real Firefox (ARC-39): a switch of Space hides
// the other Space's tabs through tabs.hide, which Ctrl+Tab then skips.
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
}

/** Opens a tab in the background, in the Space's container, and returns its id. */
const openIn = async (space: Space, path: string) =>
  (
    await sidebar.evaluate<{ id: number }>(
      `browser.tabs.create(${JSON.stringify({ url: `about:blank#${path}`, cookieStoreId: space.containerId, active: false })})`,
    )
  ).id;

const hiddenTabIds = async () =>
  (await sidebar.evaluate<{ id: number }[]>("browser.tabs.query({ hidden: true })"))
    .map((tab) => tab.id)
    .sort((a, b) => a - b);

it("hides exactly the other Space's tabs after each switch", async () => {
  const work = (await firefox.sendToCore({ type: "createSpace", name: "Work", color: "blue" })) as Space;
  const home = (await firefox.sendToCore({ type: "createSpace", name: "Home", color: "green" })) as Space;
  const workTabs = [await openIn(work, "w1"), await openIn(work, "w2")];
  const homeTabs = [await openIn(home, "h1"), await openIn(home, "h2")];

  await firefox.sendToCore({ type: "switchSpace", spaceId: home.id });
  expect(await hiddenTabIds()).toEqual(workTabs);

  await firefox.sendToCore({ type: "switchSpace", spaceId: work.id });
  expect(await hiddenTabIds()).toEqual(homeTabs);
});
