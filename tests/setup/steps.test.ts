import { describe, expect, it } from "vitest";
import { BOTH, CURRENT, ESR, setupSteps } from "../../src/entrypoints/setup/steps";

// ARC-41: the guided setup's steps, one per screen.

const ids = (channel: Parameters<typeof setupSteps>[0]) => setupSteps(channel).map((step) => step.id);

describe("the setup steps", () => {
  it("walk through Firefox's settings, pinning and the new tab page, in this order, in stable and development builds", () => {
    const expected = ["vertical-tabs", "collapse-tabs", "show-sidebar", "ctrl-tab", "pinning", "new-tab"];
    expect(ids("stable")).toEqual(expected);
    expect(ids("development")).toEqual(expected);
  });

  it("end with one channel per Firefox profile in alpha and beta builds", () => {
    for (const channel of ["alpha", "beta"] as const) {
      expect(ids(channel)).toEqual([
        "vertical-tabs",
        "collapse-tabs",
        "show-sidebar",
        "ctrl-tab",
        "pinning",
        "new-tab",
        "one-channel",
      ]);
    }
  });

  it("each have a title, a picture and at least one place in Firefox", () => {
    for (const step of setupSteps("alpha")) {
      expect(step.title, step.id).not.toBe("");
      expect(step.picture, step.id).toBe(step.id);
      expect(step.places.length, step.id).toBeGreaterThan(0);
    }
  });

  it("each say where the setting is in Firefox 140 ESR and in current Firefox, naming both where they differ", () => {
    for (const step of setupSteps("alpha")) {
      const versions = step.places.map((place) => place.versions);
      const both = versions.includes(BOTH) || (versions.includes(ESR) && versions.includes(CURRENT));
      expect(both, step.id).toBe(true);
      for (const place of step.places) expect(place.path, step.id).toContain("→");
    }
  });

  it("place Ctrl+Tab's recent-order setting under Tabs and browsing in current Firefox, which hides the General pane", () => {
    const step = setupSteps("stable").find((candidate) => candidate.id === "ctrl-tab");
    const current = step?.places.find((place) => place.versions === CURRENT);
    expect(current?.path).toBe(
      "Settings → Tabs and browsing → Tabs → Interaction → Ctrl+Tab cycles through tabs in recently used order",
    );
  });

  it("place vertical tabs under Tabs and browsing in current Firefox, which hides the General pane", () => {
    const step = setupSteps("stable").find((candidate) => candidate.id === "vertical-tabs");
    const current = step?.places.find((place) => place.versions === CURRENT);
    expect(current?.path).toBe("Settings → Tabs and browsing → Browser layout → Vertical tabs");
  });

  it("say in the pinning step that ⌘D edits another Space's pin, and that Pin tab or a drag up pins the page here (ARC-73)", () => {
    const step = setupSteps("stable").find((candidate) => candidate.id === "pinning");
    expect(step?.notes).toContain(
      "On a page another Space has pinned, ⌘D or Ctrl+D edits that Space's pinned tab. To pin the page here too, right-click its tab in the sidebar and choose “Pin tab”, or drag the tab up into the pinned tabs.",
    );
  });

  it("say to keep the new tab page when Firefox's notice asks, not to disable the extension, and where to switch back (ARC-95)", () => {
    const step = setupSteps("stable").find((candidate) => candidate.id === "new-tab");
    expect(step?.places).toEqual([{ versions: BOTH, path: "Firefox's notice “Your new tab has changed.” → Keep Changes" }]);
    expect(step?.notes).toEqual([
      "Do not disable the extension to undo the change: that turns off its Spaces and sidebar too, not only its new tab page.",
      "To go back to Firefox's own new tab page, open Settings → Home → New tabs and choose “Firefox Home (Default)”. Current Firefox names Home “Home and startup”. The extension stays on.",
    ]);
  });
});
