import { describe, expect, it } from "vitest";
import { startCore } from "../../src/core/core";
import { FakeAdapter } from "./fake-browser";

// The command bar over a web page (ARC-94, choices 28 and 30): ⌘⇧L shows the
// overlay in the tab it was pressed in, ⌘L does in a web page through the
// script that takes it there, and the toolbar button's popup opens where the
// overlay cannot run. The script runs in pages only while the flag is on.

const settled = () => new Promise((done) => setTimeout(done, 0));
const WEB_PAGE = { id: 7, url: "https://example.com/notes" };

async function started({ experimental = true } = {}) {
  const adapter = new FakeAdapter();
  const core = await startCore(adapter);
  if (experimental) await adapter.send({ type: "setExperimental", on: true });
  await settled();
  return { adapter, core, browser: adapter.browser, bar: adapter.browser.commandBar };
}

describe("⌘⇧L", () => {
  it("shows the overlay over the web page it was pressed in, and no popup", async () => {
    const { browser, bar } = await started();

    await browser.pressCommand("open-command-bar", WEB_PAGE);

    expect(bar.overlays).toEqual([7]);
    expect(bar.popupsOpened).toBe(0);
  });

  it("shows the overlay over a file the tab shows", async () => {
    const { browser, bar } = await started();

    await browser.pressCommand("open-command-bar", { id: 3, url: "file:///home/me/notes.html" });

    expect(bar.overlays).toEqual([3]);
  });

  it("opens the popup at once on Firefox's own pages and the extension's, where no overlay can run", async () => {
    const { browser, bar } = await started();

    void browser.pressCommand("open-command-bar", { id: 3, url: "about:newtab" });
    void browser.pressCommand("open-command-bar", { id: 4, url: "moz-extension://abc/sidepanel.html" });
    void browser.pressCommand("open-command-bar", { id: 5, url: undefined });

    expect(bar.popupsOpened).toBe(3);
    expect(bar.overlays).toEqual([]);
  });

  it("opens the popup where the page refused the overlay or the overlay did not get the keyboard", async () => {
    const { browser, bar } = await started();
    bar.refuseOverlay = true;

    await browser.pressCommand("open-command-bar", WEB_PAGE);

    expect(bar.popupsOpened).toBe(1);
  });

  it("does nothing while the command bar is off", async () => {
    const { browser, bar } = await started({ experimental: false });

    await browser.pressCommand("open-command-bar", WEB_PAGE);

    expect(bar.overlays).toEqual([]);
    expect(bar.popupsOpened).toBe(0);
  });
});

describe("⌘L in a web page", () => {
  it("shows the overlay over that page", async () => {
    const { bar } = await started();

    await bar.pressKeyInPage(WEB_PAGE);

    expect(bar.overlays).toEqual([7]);
    expect(bar.popupsOpened).toBe(0);
  });

  it("opens the popup where the overlay did not get the keyboard", async () => {
    const { bar } = await started();
    bar.refuseOverlay = true;

    await bar.pressKeyInPage(WEB_PAGE);

    expect(bar.popupsOpened).toBe(1);
  });

  it("does nothing while the command bar is off", async () => {
    const { bar } = await started({ experimental: false });

    await bar.pressKeyInPage(WEB_PAGE);

    expect(bar.overlays).toEqual([]);
    expect(bar.popupsOpened).toBe(0);
  });
});

describe("the script that takes ⌘L in web pages", () => {
  it("runs in pages only while the command bar is on", async () => {
    const { adapter, bar } = await started({ experimental: false });
    expect(bar.keyWatched).toBe(false);

    await adapter.send({ type: "setExperimental", on: true });
    await settled();
    expect(bar.keyWatched).toBe(true);

    await adapter.send({ type: "setExperimental", on: false });
    await settled();
    expect(bar.keyWatched).toBe(false);
  });

  it("runs again after a restart while the command bar is on", async () => {
    const { adapter, bar } = await started();
    adapter.browser.restart();
    bar.keyWatched = false;

    await startCore(adapter);
    await settled();

    expect(bar.keyWatched).toBe(true);
  });
});
