import { afterAll, beforeAll, expect, it } from "vitest";
import { startFirefox, type Firefox, type Page } from "./harness";

// The command bar as the toolbar button's popup (ARC-91, choice 30) in a real
// Firefox: ⌘⇧L (Ctrl+Shift+L here) opens it only while the experimental
// feature is on, typing finds a pinned tab of the active Space, and Enter
// focuses its bound tab. The keys are real key presses in the browser window.
let firefox: Firefox;
let sidebar: Page;

beforeAll(async () => {
  firefox = await startFirefox();
  sidebar = await firefox.openSidebarPage();
});

afterAll(() => firefox?.close());

/** The toolbar button's popup as Firefox shows it: its page and whether its panel is open. */
const popup = () =>
  firefox.runPrivileged<{ url: string; state: string } | null>(`(() => {
    const win = Services.wm.getMostRecentWindow("navigator:browser");
    const browser = win.document.querySelector(".webextension-popup-browser");
    return browser && { url: browser.currentURI.spec, state: browser.closest("panel")?.state };
  })()`);

/**
 * Gives the popup the keyboard, as the user's own window does; headless
 * Firefox has no window manager that focuses the popup by itself.
 */
const focusPopup = () =>
  firefox.runPrivileged(`(() => {
    const win = Services.wm.getMostRecentWindow("navigator:browser");
    win.document.querySelector(".webextension-popup-browser").focus();
    return true;
  })()`);

/** What the popup's page shows, read from the extension's own sidebar page in its tab. */
const bar = () =>
  sidebar.evaluate<{ typed: string; fieldFocused: boolean; rows: string[] } | null>(`(() => {
    const [view] = browser.extension.getViews({ type: "popup" });
    if (!view) return null;
    const field = view.document.querySelector("input");
    return {
      typed: field?.value ?? "",
      fieldFocused: field !== null && view.document.activeElement === field,
      rows: [...view.document.querySelectorAll('[role="option"]')].map((row) => row.textContent.replace(/\\s+/g, " ").trim()),
    };
  })()`);

const activeTab = async () =>
  (await sidebar.evaluate<{ id: number }[]>(`browser.tabs.query({ active: true, lastFocusedWindow: true })`))[0]?.id;

it("does nothing on Ctrl+Shift+L while the command bar is off", async () => {
  await firefox.pressKey("Ctrl+Shift+L");
  // The core answers a message only after it handled the command before it.
  await firefox.sendToCore({ type: "experimentalSetting" });
  await new Promise((done) => setTimeout(done, 300));

  expect((await popup())?.state ?? "closed").toBe("closed");
});

it("with the command bar on, Ctrl+Shift+L opens the popup, typing finds a pinned tab, and Enter focuses it", async () => {
  await firefox.sendToCore({ type: "setExperimental", on: true });
  const space = (await firefox.sendToCore({ type: "createSpace", name: "Work", color: "blue" })) as {
    id: string;
    containerId: string;
    folderId: string;
  };
  await firefox.switchToEmptySpace(space);
  const entry = await sidebar.evaluate<{ id: string }>(
    `browser.bookmarks.create({ parentId: ${JSON.stringify(space.folderId)}, title: "Zebra notes", url: "about:blank" })`,
  );
  await firefox.sendToCore({ type: "openEntry", entryId: entry.id });
  const tree = (await firefox.sendToCore({ type: "pinnedTree" })) as { children: { tabId: number }[] };
  const bound = tree.children[0]!.tabId;
  const other = await sidebar.evaluate<{ id: number }>(
    `browser.tabs.create({ url: "about:blank", cookieStoreId: ${JSON.stringify(space.containerId)} })`,
  );
  await expect.poll(activeTab).toBe(other.id);

  // ARC-109 diagnostics, removed once the cause is found.
  await sidebar.evaluate(`browser.runtime.getBackgroundPage().then((bg) => {
    bg.__diag = [];
    const t0 = performance.now();
    const note = (what) => bg.__diag.push(Math.round(performance.now() - t0) + "ms " + what);
    const original = bg.browser.action.openPopup.bind(bg.browser.action);
    bg.browser.action.openPopup = (...args) => {
      note("openPopup called");
      const result = original(...args);
      result.then(() => note("openPopup resolved"), (error) => note("openPopup rejected: " + error));
      return result;
    };
    bg.browser.commands.onCommand.addListener((name, tab) => note("onCommand " + name + " tab " + tab?.id + " " + tab?.url));
    bg.browser.runtime.onMessage.addListener((message, sender) => { if (message?.type === "commandKey") note("commandKey from tab " + sender.tab?.id); });
    return true;
  })`);
  const focusInfo = () =>
    firefox.runPrivileged(`(() => {
      const win = Services.wm.getMostRecentWindow("navigator:browser");
      const el = Services.focus.focusedElement;
      return {
        element: el ? el.localName + (el.id ? "#" + el.id : "") + (el.isRemoteBrowser ? " remote" : "") : null,
        focusedWindow: String(Services.focus.focusedWindow?.location?.href),
        activeWindowIsBrowser: Services.focus.activeWindow === win,
        windowHasFocus: win.document.hasFocus(),
        selected: win.gBrowser.selectedBrowser.currentURI.spec,
        selectedBusy: win.gBrowser.selectedTab.hasAttribute("busy"),
      };
    })()`);
  process.stderr.write("\nARC-109 before key: " + JSON.stringify(await focusInfo()));
  await firefox.pressKey("Ctrl+Shift+L");
  const report = async () => {
    process.stderr.write("\nARC-109 after key: " + JSON.stringify(await focusInfo()));
    process.stderr.write("\nARC-109 background: " + JSON.stringify(await sidebar.evaluate(`browser.runtime.getBackgroundPage().then((bg) => bg.__diag)`)));
    process.stderr.write("\nARC-109 popup: " + JSON.stringify(await popup()) + "\n");
  };
  try {
    // A popup can take over a second to load and show on a busy machine.
    await expect.poll(popup, { timeout: 5000 }).toEqual({ url: expect.stringMatching(/\/popup\.html$/), state: "open" });
  } finally {
    await report();
  }
  await focusPopup();
  await expect.poll(bar, { timeout: 5000 }).toMatchObject({ fieldFocused: true });
  for (const letter of "ZEBRA") await firefox.pressKey(letter);

  await expect.poll(bar).toEqual({
    typed: "ZEBRA",
    fieldFocused: true,
    rows: ["Z Zebra notes Pinned tab", expect.stringMatching(/^Search “ZEBRA” with .+ Ctrl\+Enter$/)],
  });

  await firefox.pressKey("Enter");

  await expect.poll(activeTab, { timeout: 5000 }).toBe(bound);
  await expect.poll(async () => (await popup())?.state ?? "closed").toBe("closed");
});
