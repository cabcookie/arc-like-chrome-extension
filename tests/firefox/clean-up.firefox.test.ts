import { afterAll, beforeAll, expect, it } from "vitest";
import { startFirefox, type Firefox, type Page } from "./harness";

// The clean-up of temporary tabs in a real Firefox (ARC-81): with the
// experimental switch on, a temporary tab unused for longer than 7 days closes
// when the core starts, into Firefox's Recently Closed list, and a bound tab
// just as old stays open. The add-on is disabled and enabled again, which
// starts its background script anew. The clean-up counts no tab as unused from
// before it took effect, so the test stores that it took effect 8 days ago.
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

const EIGHT_DAYS = 8 * 24 * 60 * 60 * 1000;
const OLD_URL = "about:blank#old";

/** Opens a tab in the background, in the Space's container, and returns its id. */
const openIn = async (space: Space, url: string) =>
  (await sidebar.evaluate<{ id: number }>(
    `browser.tabs.create(${JSON.stringify({ url, cookieStoreId: space.containerId, active: false })})`,
  )).id;

/** Makes Firefox take the tab as last used eight days ago, which no extension API can do. */
const age = (tabId: number) =>
  firefox.runPrivileged(`(() => {
    const { ExtensionParent } = ChromeUtils.importESModule("resource://gre/modules/ExtensionParent.sys.mjs");
    const tab = ExtensionParent.apiManager.global.tabTracker.getTab(${tabId});
    tab.updateLastAccessed(Date.now() - ${EIGHT_DAYS});
    return true;
  })()`);

/** Disables the add-on and enables it again, so its core starts anew. */
const restartAddOn = async () => {
  const id = await sidebar.evaluate<string>("browser.runtime.id");
  await firefox.runPrivileged(`(async () => {
    const { AddonManager } = ChromeUtils.importESModule("resource://gre/modules/AddonManager.sys.mjs");
    const addon = await AddonManager.getAddonByID(${JSON.stringify(id)});
    await addon.disable();
    await addon.enable();
    return true;
  })()`);
};

const recentlyClosedUrls = () =>
  firefox.runPrivileged<string[]>(`(() => {
    const win = Services.wm.getMostRecentWindow("navigator:browser");
    return win.SessionStore.getClosedTabDataForWindow(win).map((closed) => closed.state.entries.at(-1)?.url);
  })()`);

it("closes an old temporary tab when the core starts and keeps an old bound tab", async () => {
  await firefox.sendToCore({ type: "setExperimental", on: true });
  const space = (await firefox.sendToCore({ type: "createSpace", name: "Work", color: "blue" })) as Space;
  await firefox.switchToEmptySpace(space);
  const old = await openIn(space, OLD_URL);
  const pinned = await openIn(space, "about:blank#pinned");
  await expect
    .poll(async () => ((await firefox.sendToCore({ type: "temporaryTabs" })) as { id: number }[]).map((t) => t.id))
    .toContain(pinned);
  await firefox.sendToCore({ type: "pinTab", tabId: pinned });
  // The selected tab must survive the restart: when the extension's own page
  // closes while selected, Firefox selects a neighbour and marks it as just used.
  await firefox.openTab("about:blank");
  await age(old);
  await age(pinned);
  await sidebar.evaluate(
    `browser.storage.local.set({ cleanUp: { version: 1, period: "7d", effectiveSince: Date.now() - ${EIGHT_DAYS} } })`,
  );

  await restartAddOn();
  sidebar = await firefox.openSidebarPage();

  const openIds = () => sidebar.evaluate<number[]>("browser.tabs.query({}).then((tabs) => tabs.map((t) => t.id))");
  await expect.poll(openIds, { timeout: 10_000 }).not.toContain(old);
  expect(await openIds()).toContain(pinned);
  expect(await recentlyClosedUrls()).toContain(OLD_URL);
});
