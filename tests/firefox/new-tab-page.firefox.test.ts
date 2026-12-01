import { afterAll, beforeAll, expect, it } from "vitest";
import { startFirefox, type Firefox, type Page } from "./harness";

// The extension's new tab page in a real Firefox (ARC-95, choice 29): Ctrl+T
// (⌘T on a Mac) opens it, adoption reopens it in the active Space, and with
// the command bar on its field gets the keyboard, typing finds a pinned tab,
// and Enter focuses that tab and closes the new tab. With the command bar off
// the page stays empty and Firefox's address bar has the keyboard. Both
// answer Firefox's notice about the changed new tab page first, as the setup
// guide asks: until the user answers it, the notice holds the keyboard. The
// keys are real key presses in the browser window.
let firefox: Firefox;
let sidebar: Page;

beforeAll(async () => {
  firefox = await startFirefox();
  sidebar = await firefox.openSidebarPage();
});

afterAll(() => firefox?.close());

interface FirefoxTab {
  id: number;
  url: string;
  active: boolean;
  cookieStoreId: string;
}

const NEW_TAB_PAGE = /^moz-extension:\/\/[^/]+\/newtab\.html$/;

const tabs = () => sidebar.evaluate<FirefoxTab[]>("browser.tabs.query({})");

const activeTab = async () =>
  (await sidebar.evaluate<FirefoxTab[]>(`browser.tabs.query({ active: true, lastFocusedWindow: true })`))[0];

/** Where the browser window's keyboard focus is: Firefox's address bar, or the selected tab's page. */
const windowFocus = () =>
  firefox.runPrivileged<"address bar" | "page" | "elsewhere">(`(() => {
    const win = Services.wm.getMostRecentWindow("navigator:browser");
    if (win.gURLBar.focused) return "address bar";
    return win.document.activeElement === win.gBrowser.selectedBrowser ? "page" : "elsewhere";
  })()`);

/** What the new tab page in the tab with the URL shows, read in that page itself. */
const newTabPage = async (url: string) =>
  (await firefox.tabAt(url)).evaluate<{ field: boolean; fieldFocused: boolean; typed: string; rows: string[]; text: string }>(`(() => {
    const field = document.querySelector("input");
    return {
      field: field !== null,
      fieldFocused: field !== null && document.activeElement === field && document.hasFocus(),
      typed: field?.value ?? "",
      rows: [...document.querySelectorAll('[role="option"]')].map((row) => row.textContent.replace(/\\s+/g, " ").trim()),
      text: document.body.textContent.trim(),
    };
  })()`);

/**
 * Answers Firefox's notice "Your new tab has changed" with Keep Changes, as
 * the setup guide asks: until then Firefox keeps its address bar unfocused on
 * a new tab, to show the notice.
 */
const keepChanges = () =>
  firefox.runPrivileged(`(async () => {
    const { ExtensionSettingsStore } = ChromeUtils.importESModule("resource://gre/modules/ExtensionSettingsStore.sys.mjs");
    const { AboutNewTab } = ChromeUtils.importESModule("resource:///modules/AboutNewTab.sys.mjs");
    await ExtensionSettingsStore.initialize();
    const { id } = ExtensionSettingsStore.getSetting("url_overrides", "newTabURL");
    await ExtensionSettingsStore.addSetting(id, "newTabNotification", id, true, () => false);
    AboutNewTab.willNotifyUser = false;
    return id;
  })()`);

/** A new Space, switched to with no tab in it. */
async function emptySpace(name: string) {
  const space = (await firefox.sendToCore({ type: "createSpace", name, color: "blue" })) as {
    id: string;
    containerId: string;
    folderId: string;
  };
  await firefox.switchToEmptySpace(space);
  return space;
}

/** The new tab page's tab in the Space, once adoption has reopened it there and closed the original. */
async function newTabIn(containerId: string, before: Set<number>) {
  let found: FirefoxTab | undefined;
  await expect
    .poll(
      async () => {
        const all = (await tabs()).filter((tab) => !before.has(tab.id) && tab.url !== "about:preferences");
        found = all.length === 1 && all[0]!.cookieStoreId === containerId ? all[0] : undefined;
        return found;
      },
      { timeout: 5000 },
    )
    .toMatchObject({ url: expect.stringMatching(NEW_TAB_PAGE), active: true });
  return found!;
}

it("with the command bar off, Ctrl+T opens an empty page in the active Space, and Firefox's address bar has the keyboard", async () => {
  const space = await emptySpace("Quiet");
  await keepChanges();
  const before = new Set((await tabs()).map((tab) => tab.id));

  await firefox.pressKey("Ctrl+T");

  const newTab = await newTabIn(space.containerId, before);
  await expect.poll(() => newTabPage(newTab.url), { timeout: 5000 }).toEqual({ field: false, fieldFocused: false, typed: "", rows: [], text: "" });
  await expect.poll(windowFocus).toBe("address bar");
  // The next test reads its new tab page by its address, which this one shares.
  await sidebar.evaluate(`browser.tabs.remove(${newTab.id})`);
});

it("with the command bar on, Ctrl+T gives the bar's field the keyboard, typing finds a pinned tab, and Enter focuses it and closes the new tab", async () => {
  await firefox.sendToCore({ type: "setExperimental", on: true });
  const space = await emptySpace("Work");
  await keepChanges();
  const entry = await sidebar.evaluate<{ id: string }>(
    `browser.bookmarks.create({ parentId: ${JSON.stringify(space.folderId)}, title: "Zebra notes", url: "about:blank" })`,
  );
  await firefox.sendToCore({ type: "openEntry", entryId: entry.id });
  const tree = (await firefox.sendToCore({ type: "pinnedTree" })) as { children: { tabId: number }[] };
  const bound = tree.children[0]!.tabId;
  const before = new Set((await tabs()).map((tab) => tab.id));

  await firefox.pressKey("Ctrl+T");

  const newTab = await newTabIn(space.containerId, before);
  const shown = () => newTabPage(newTab.url);
  await expect.poll(shown, { timeout: 5000 }).toMatchObject({ field: true, fieldFocused: true });
  await expect.poll(windowFocus).toBe("page");
  for (const letter of "ZEBRA") await firefox.pressKey(letter);

  await expect.poll(shown).toMatchObject({
    typed: "ZEBRA",
    fieldFocused: true,
    rows: ["Z Zebra notes Pinned tab", expect.stringMatching(/^Search “ZEBRA” with .+ Ctrl\+Enter$/)],
  });

  await firefox.pressKey("Enter");

  await expect.poll(async () => (await activeTab())?.id, { timeout: 5000 }).toBe(bound);
  await expect.poll(async () => (await tabs()).some((tab) => tab.id === newTab.id)).toBe(false);
});
