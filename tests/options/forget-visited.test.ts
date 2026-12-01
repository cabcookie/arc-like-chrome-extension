// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from "vitest";
import { showForgetVisitedPages } from "../../src/entrypoints/options/forget-visited";
import { fakeCore, loadOptionsPage, settle, text } from "./fake-core";

// ARC-92, frame 32, choice 35: the button that empties every Space's list of
// visited pages at once, without a confirmation.

beforeEach(loadOptionsPage);

const button = () => document.querySelector<HTMLButtonElement>("button[data-forget-visited]")!;

describe("Forget visited pages on the options page", () => {
  it("is a button with the design doc's name and grey line", async () => {
    await showForgetVisitedPages(document, fakeCore().send);

    expect(text(button())).toBe("Forget visited pages");
    expect(button().type).toBe("button");
    expect(text(document.querySelector("[data-forget-visited-note]"))).toBe(
      "The command bar keeps the pages you visit in each Space, on this device only, to find them again. This forgets them in every Space. Firefox's own history stays as it is.",
    );
  });

  it("asks the core to forget every Space's visited pages on one click, without a confirmation", async () => {
    const core = fakeCore();
    let confirmed = false;
    window.confirm = () => {
      confirmed = true;
      return true;
    };
    await showForgetVisitedPages(document, core.send);

    button().click();
    await settle();

    expect(core.sent).toEqual([{ type: "forgetVisitedPages" }]);
    expect(confirmed).toBe(false);
  });
});
