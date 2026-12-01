// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from "vitest";
import { showForgetVisitedPages } from "../../src/entrypoints/options/forget-visited";
import { fakeCore, loadOptionsPage, settle, text } from "./fake-core";

// ARC-92, frame 32, choice 35: the button that empties every Space's list of
// visited pages at once, without a confirmation. ARC-97: it is grey while
// every list is empty.

beforeEach(loadOptionsPage);

const button = () => document.querySelector<HTMLButtonElement>("button[data-forget-visited]")!;

describe("Forget visited pages on the options page", () => {
  it("is a button with the design doc's name and grey line", () => {
    const core = fakeCore();
    void showForgetVisitedPages(document, core.send, core.onReport);

    expect(text(button())).toBe("Forget visited pages");
    expect(button().type).toBe("button");
    expect(text(document.querySelector("[data-forget-visited-note]"))).toBe(
      "The command bar keeps the pages you visit in each Space, on this device only, to find them again. This forgets them in every Space. Firefox's own history stays as it is.",
    );
  });

  it("asks the core to forget every Space's visited pages on one click, without a confirmation", async () => {
    const core = fakeCore({ held: true });
    let confirmed = false;
    window.confirm = () => {
      confirmed = true;
      return true;
    };
    await showForgetVisitedPages(document, core.send, core.onReport);

    button().click();
    await settle();

    expect(core.sent).toContainEqual({ type: "forgetVisitedPages" });
    expect(confirmed).toBe(false);
  });

  it("shows only while the flag command-bar is on", () => {
    const setting = button().closest<HTMLElement>("[data-flag]")!;

    expect(setting.dataset.flag).toBe("command-bar");
    expect(setting.hidden).toBe(true);
  });
});

describe("Forget visited pages turns grey once every list is empty (ARC-97)", () => {
  it("is grey until the core has answered", () => {
    const core = fakeCore({ held: true });
    void showForgetVisitedPages(document, core.send, core.onReport);

    expect(button().disabled).toBe(true);
  });

  it("is grey while every Space's list is empty", async () => {
    const core = fakeCore({ held: false });
    await showForgetVisitedPages(document, core.send, core.onReport);

    expect(core.sent).toContainEqual({ type: "visitedPagesHeld" });
    expect(button().disabled).toBe(true);
  });

  it("can be clicked while a list holds a page", async () => {
    const core = fakeCore({ held: true });
    await showForgetVisitedPages(document, core.send, core.onReport);

    expect(button().disabled).toBe(false);
  });

  it("turns grey right after a click on it", async () => {
    const core = fakeCore({ held: true });
    await showForgetVisitedPages(document, core.send, core.onReport);

    button().click();

    expect(button().disabled).toBe(true);
  });

  it("follows the core's reports: enabled once a page is recorded, grey once every list is empty", async () => {
    const core = fakeCore({ held: false });
    await showForgetVisitedPages(document, core.send, core.onReport);

    core.report({ type: "visitedPagesChanged", held: true });
    expect(button().disabled).toBe(false);
    core.report({ type: "somethingElse", held: false });
    expect(button().disabled).toBe(false);
    core.report({ type: "visitedPagesChanged", held: false });
    expect(button().disabled).toBe(true);
  });

  it("keeps a report that came before the core's answer", async () => {
    const core = fakeCore({ held: false });
    const shown = showForgetVisitedPages(document, core.send, core.onReport);
    core.report({ type: "visitedPagesChanged", held: true });
    await shown;

    expect(button().disabled).toBe(false);
  });
});
