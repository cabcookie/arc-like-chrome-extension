// The options page where the user finds it: inside about:addons, in the
// add-on's Preferences, and Firefox's file picker for a test (ARC-117).
// about:addons shows the page in a browser element of its own, which WebDriver
// BiDi does not list as a frame; an extension page reaches its window with
// browser.extension.getViews(), and a click at its place in about:addons
// reaches it as the user's click does.

import type { Firefox, Page } from "./harness";
import { EXTENSION_ID } from "./profile";

/** The options page inside about:addons. */
export interface AddonsOptions {
  /** Runs an expression in the options page, where `options` is its window, and returns its value as JSON. */
  evaluate<T = unknown>(expression: string): Promise<T>;
  /** Clicks the centre of the options page's element that matches the selector, as the user does. */
  click(selector: string): Promise<void>;
}

const OPTIONS_WINDOW = `browser.extension.getViews().find((view) => view.location.pathname === "/options.html")`;

/**
 * Opens about:addons in a new tab at the extension's Preferences, and returns
 * the options page it shows once the page is there. `extensionPage` is any of
 * the extension's own pages, such as the sidebar page.
 */
export async function openAddonsOptions(firefox: Firefox, extensionPage: Page): Promise<AddonsOptions> {
  const addons = await firefox.openTab("about:addons");
  await addons.evaluate(
    `gViewController.loadView(${JSON.stringify(`addons://detail/${encodeURIComponent(EXTENSION_ID)}/preferences`)})`,
  );
  const evaluate = <T>(expression: string) =>
    extensionPage.evaluate<T>(`((options) => (${expression}))(${OPTIONS_WINDOW})`);
  for (let tries = 0; ; tries++) {
    const ready = await extensionPage.evaluate<boolean>(`${OPTIONS_WINDOW}?.document.readyState === "complete"`);
    if (ready) break;
    if (tries >= 50) throw new Error("about:addons did not show the options page");
    await new Promise((done) => setTimeout(done, 100));
  }
  return {
    evaluate,
    async click(selector) {
      const target = JSON.stringify(selector);
      // about:addons draws the page at its full height and scrolls itself. The
      // page learns where about:addons put it a moment after a scroll or a
      // change of its height, and a click before then lands where it was: the
      // page tells which element the click reached, and a missed one is tried again.
      for (let tries = 0; tries < 10; tries++) {
        const inside = await evaluate<{ x: number; y: number }>(`(() => {
          options.arcClicked = undefined;
          options.document.addEventListener("click", (event) => {
            options.arcClicked = event.target.closest(${target}) !== null;
          }, { capture: true, once: true });
          const box = options.document.querySelector(${target}).getBoundingClientRect();
          return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
        })()`);
        const at = await addons.evaluate<{ x: number; y: number }>(`(() => {
          const browser = document.querySelector("#addon-inline-options");
          window.scrollBy({ top: browser.getBoundingClientRect().top + ${inside.y} - window.innerHeight / 2, behavior: "instant" });
          const box = browser.getBoundingClientRect();
          return { x: box.left + ${inside.x}, y: box.top + ${inside.y} };
        })()`);
        await addons.clickAt(at.x, at.y);
        if (await evaluate<boolean | null>("options.arcClicked ?? null")) return;
        await new Promise((done) => setTimeout(done, 100));
      }
      throw new Error(`No click reached ${selector} in the options page inside about:addons`);
    },
  };
}

/**
 * Puts a file picker in place of Firefox's own that counts how often it opens
 * and answers with the file at `path`, as the user who picks it does. Returns
 * a privileged expression that reads the count.
 */
export async function pickFileWith(firefox: Firefox, path: string): Promise<() => Promise<number>> {
  await firefox.runPrivileged(`(() => {
    const file = Cc["@mozilla.org/file/local;1"].createInstance(Ci.nsIFile);
    file.initWithPath(${JSON.stringify(path)});
    globalThis.arcFilePickerOpened = 0;
    const picker = {
      QueryInterface: ChromeUtils.generateQI(["nsIFilePicker"]),
      init() { globalThis.arcFilePickerOpened++; },
      appendFilters() {}, appendFilter() {}, appendRawFilter() {},
      defaultString: "", defaultExtension: "", filterIndex: 0, displayDirectory: null, displaySpecialDirectory: "",
      okButtonLabel: "", addToRecentDocs: false, mode: Ci.nsIFilePicker.modeOpen,
      get file() { return file; },
      get files() { return [file].values(); },
      open(callback) { callback.done(Ci.nsIFilePicker.returnOK); },
    };
    Components.manager.QueryInterface(Ci.nsIComponentRegistrar).registerFactory(
      Services.uuid.generateUUID(), "A test's file picker", "@mozilla.org/filepicker;1",
      { createInstance: (iid) => picker.QueryInterface(iid) },
    );
    return true;
  })()`);
  return () => firefox.runPrivileged<number>("globalThis.arcFilePickerOpened");
}

/** The downloads Firefox has finished, oldest first, with where it saved each one. */
export const finishedDownloads = (firefox: Firefox) =>
  firefox.runPrivileged<{ path: string; source: string }[]>(`(async () => {
    const { Downloads } = ChromeUtils.importESModule("resource://gre/modules/Downloads.sys.mjs");
    const list = await Downloads.getList(Downloads.ALL);
    return (await list.getAll()).filter((d) => d.succeeded).map((d) => ({ path: d.target.path, source: d.source.url }));
  })()`);
