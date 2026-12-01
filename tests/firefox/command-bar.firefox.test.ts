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
  // ARC-109 diagnostics, removed once the cause is found. Set up before the
  // tabs open, so the key press keeps the test's own timing.
  await sidebar.evaluate(`browser.runtime.getBackgroundPage().then((bg) => {
    bg.__diag = [];
    const note = (what) => bg.__diag.push(Date.now() + " bg " + what);
    const original = bg.browser.action.openPopup.bind(bg.browser.action);
    bg.browser.action.openPopup = (...args) => {
      note("openPopup called");
      const result = original(...args);
      result.then(() => note("openPopup resolved"), (error) => note("openPopup rejected: " + error));
      return result;
    };
    bg.browser.commands.onCommand.addListener((name, tab) => note("onCommand " + name + " tab " + tab?.id));
    bg.browser.runtime.onMessage.addListener((message, sender) => { if (message?.type === "commandKey") note("commandKey from tab " + sender.tab?.id); });
    bg.browser.tabs.onActivated.addListener((info) => note("tab activated " + info.tabId));
    bg.browser.tabs.onCreated.addListener((tab) => note("tab created " + tab.id));
    bg.browser.tabs.onRemoved.addListener((id) => note("tab removed " + id));
    bg.browser.tabs.onUpdated.addListener((id, change) => note("tab updated " + id + " " + JSON.stringify(change)));
    bg.browser.windows.onFocusChanged.addListener((id) => note("window focus " + id));
    return true;
  })`);
  await firefox.runPrivileged(`(() => {
    const win = Services.wm.getMostRecentWindow("navigator:browser");
    const log = (win.__arc109 = []);
    const note = (what) => log.push(Date.now() + " chrome " + what);
    for (const type of ["popupshowing", "popupshown", "popuphiding", "popuphidden"]) {
      win.addEventListener(type, (event) => note(type + " " + event.target.localName + "#" + event.target.id), true);
    }
    win.addEventListener("keydown", (event) => note("keydown " + event.key + " target " + event.target.localName + "#" + event.target.id), true);
    win.addEventListener("TabSelect", (event) => note("TabSelect " + event.target.linkedBrowser.currentURI.spec), true);
    Services.obs.addObserver((subject, topic) => note(topic), "browser-window-focus-changed");
    win.addEventListener("focus", (event) => note("focus " + event.target.localName + "#" + (event.target.id ?? "")), true);
    return true;
  })()`);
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

  const keyAt = Date.now();
  await firefox.pressKey("Ctrl+Shift+L");
  try {
    // A popup can take over a second to load and show on a busy machine.
    await expect.poll(popup, { timeout: 5000 }).toEqual({ url: expect.stringMatching(/\/popup\.html$/), state: "open" });
  } finally {
    const background = await sidebar.evaluate<string[]>(`browser.runtime.getBackgroundPage().then((bg) => bg.__diag)`);
    const chrome = await firefox.runPrivileged<string[]>(`Services.wm.getMostRecentWindow("navigator:browser").__arc109`);
    const lines = [...background, ...chrome, keyAt + " test key pressed"].sort();
    process.stderr.write("\nARC-109 events:\n" + lines.map((line) => "ARC-109 " + line).join("\n") + "\nARC-109 popup: " + JSON.stringify(await popup()) + "\n");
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
