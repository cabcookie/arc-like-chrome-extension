// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from "vitest";
import { showExperimentalFeatures } from "../../src/entrypoints/options/experimental-section";
import { fakeCore, loadOptionsPage, settle, text } from "./fake-core";

// ARC-92, frames 32 and 33, choice 39: the Experimental features section, and
// the settings that show only while their feature's flag is on.

beforeEach(loadOptionsPage);

const FEATURES = [
  { id: "command-bar", name: "Command bar", description: "Search the active Space's pinned tabs, open tabs and visited pages." },
  { id: "temporary-tab-clean-up", name: "Temporary tab clean-up", description: "Closes temporary tabs you have not used for a set period." },
  { id: "split-pairs", name: "Split pairs", description: "⌥-click opens a link next to the page, in a second window of the Space." },
];

const section = () => document.querySelector<HTMLElement>("[data-experimental]")!;
const checkbox = () => document.querySelector<HTMLInputElement>("input[data-experimental-switch]")!;
const shown = (element: Element | null) => element !== null && element.closest("[hidden]") === null;
const cleanUp = () => document.querySelector("select[data-clean-up]");
const forget = () => document.querySelector("button[data-forget-visited]");

describe("the Experimental features section on the options page", () => {
  it("is a section of its own, below a line, under its heading, after the setup guide link", async () => {
    await showExperimentalFeatures(document, fakeCore({ features: FEATURES }).send);

    expect(text(section().querySelector("h2"))).toBe("Experimental features");
    expect(section().previousElementSibling?.tagName).toBe("HR");
    const setup = [...document.querySelectorAll("a")].find((a) => text(a) === "Open the setup guide")!;
    expect(setup.compareDocumentPosition(section()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("has one checkbox with the design doc's label and grey line", async () => {
    await showExperimentalFeatures(document, fakeCore({ features: FEATURES }).send);

    expect(section().querySelectorAll("input[type='checkbox']")).toHaveLength(1);
    expect(text(checkbox().labels?.[0])).toBe("Turn on experimental features");
    expect(text(section().querySelector("[data-experimental-note]"))).toBe(
      "Features that are not finished. They can change or go away with an update. None of them touches your bookmarks or lets one Space see another's logins.",
    );
  });

  it("is off when the core says the switch is off, as after install, and on when it is on", async () => {
    await showExperimentalFeatures(document, fakeCore({ experimental: false }).send);
    expect(checkbox().checked).toBe(false);
    expect(checkbox().disabled).toBe(false);

    loadOptionsPage();
    await showExperimentalFeatures(document, fakeCore({ experimental: true }).send);
    expect(checkbox().checked).toBe(true);
  });

  it("lists every feature with its name and what it does, whether the switch is on or off", async () => {
    for (const experimental of [false, true]) {
      loadOptionsPage();
      await showExperimentalFeatures(document, fakeCore({ experimental, features: FEATURES }).send);

      const items = [...section().querySelectorAll("[data-feature-list] li")];
      expect(items.map((item) => [text(item.querySelector("[data-feature-name]")), text(item.querySelector("p"))])).toEqual([
        ["Command bar", FEATURES[0]!.description],
        ["Temporary tab clean-up", FEATURES[1]!.description],
        ["Split pairs", FEATURES[2]!.description],
      ]);
      expect(shown(section().querySelector("[data-feature-list]"))).toBe(true);
      expect(shown(section().querySelector("[data-no-features]"))).toBe(false);
    }
  });

  it("says when the version has no experimental features", async () => {
    await showExperimentalFeatures(document, fakeCore({ features: [] }).send);

    expect(text(section().querySelector("[data-no-features]"))).toBe("This version has no experimental features.");
    expect(shown(section().querySelector("[data-no-features]"))).toBe(true);
    expect(section().querySelectorAll("[data-feature-list] li")).toHaveLength(0);
  });

  it("links to the beta section of the website's install page, in a tab of its own", async () => {
    await showExperimentalFeatures(document, fakeCore().send);

    const link = [...section().querySelectorAll("a")].find((a) => text(a) === "Try new features earlier in the beta");
    expect(link?.getAttribute("href")).toBe("https://cabcookie.github.io/browse-like-with-arc/install.html#beta");
    expect(link?.target).toBe("_blank");
  });

  it("turns every experimental feature on and off at once, with no Save button", async () => {
    const core = fakeCore({ features: FEATURES });
    await showExperimentalFeatures(document, core.send);

    checkbox().click();
    await settle();
    checkbox().click();
    await settle();

    expect(core.sent.filter((message) => (message as { type: string }).type === "setExperimental")).toEqual([
      { type: "setExperimental", on: true },
      { type: "setExperimental", on: false },
    ]);
  });
});

describe("the settings behind a flag on the options page", () => {
  it("hides the clean-up period and Forget visited pages while the switch is off", async () => {
    expect(shown(cleanUp())).toBe(false);
    expect(shown(forget())).toBe(false);

    await showExperimentalFeatures(document, fakeCore({ experimental: false, features: FEATURES }).send);

    expect(shown(cleanUp())).toBe(false);
    expect(shown(document.querySelector("[data-clean-up-note]"))).toBe(false);
    expect(shown(forget())).toBe(false);
  });

  it("shows them while the switch is on, and updates when it changes", async () => {
    await showExperimentalFeatures(document, fakeCore({ experimental: true, features: FEATURES }).send);
    expect(shown(cleanUp())).toBe(true);
    expect(shown(document.querySelector("[data-clean-up-note]"))).toBe(true);
    expect(shown(forget())).toBe(true);

    checkbox().click();
    await settle();
    expect(shown(cleanUp())).toBe(false);
    expect(shown(forget())).toBe(false);

    checkbox().click();
    await settle();
    expect(shown(cleanUp())).toBe(true);
    expect(shown(forget())).toBe(true);
  });

  it("shows each only while its own flag is on: the clean-up with temporary-tab-clean-up, the button with command-bar", async () => {
    const onlyCommandBar = FEATURES.filter((feature) => feature.id === "command-bar");
    await showExperimentalFeatures(document, fakeCore({ experimental: true, features: onlyCommandBar }).send);

    expect(shown(cleanUp())).toBe(false);
    expect(shown(forget())).toBe(true);

    loadOptionsPage();
    const onlyCleanUp = FEATURES.filter((feature) => feature.id === "temporary-tab-clean-up");
    await showExperimentalFeatures(document, fakeCore({ experimental: true, features: onlyCleanUp }).send);

    expect(shown(cleanUp())).toBe(true);
    expect(shown(forget())).toBe(false);
  });
});
