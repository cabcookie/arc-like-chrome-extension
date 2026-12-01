import { describe, expect, it } from "vitest";
import { EXPERIMENTAL_FEATURES } from "../../src/core/experimental/features";

// ARC-80: one list in code of the features behind flags (GENESIS.md, requirement 13).
describe("the registry of experimental features", () => {
  it("gives each feature a short name the options page shows (ARC-92)", () => {
    expect(EXPERIMENTAL_FEATURES.map((feature) => [feature.id, feature.name])).toEqual([
      ["command-bar", "Command bar"],
      ["temporary-tab-clean-up", "Temporary tab clean-up"],
      ["split-pairs", "Split pairs"],
    ]);
  });

  it("gives each feature a unique id and a one-line description", () => {
    const ids = EXPERIMENTAL_FEATURES.map((feature) => feature.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const feature of EXPERIMENTAL_FEATURES) {
      expect(feature.id).toMatch(/^[a-z][a-z0-9-]*$/);
      expect(feature.description).toMatch(/^\S[^\n]*$/);
    }
  });

  it("lists the clean-up of temporary tabs (ARC-81)", () => {
    expect(EXPERIMENTAL_FEATURES.map((feature) => feature.id)).toContain("temporary-tab-clean-up");
  });

  it("lists the command bar (ARC-79), whose visited pages are recorded only while it is on", () => {
    expect(EXPERIMENTAL_FEATURES).toContainEqual({
      id: "command-bar",
      name: "Command bar",
      description: expect.stringMatching(/^Search the active Space/),
    });
  });
});

// ARC-85: split pairs ship behind their flag.
describe("the split-pairs feature", () => {
  it("is in the registry with its one line", () => {
    expect(EXPERIMENTAL_FEATURES).toContainEqual({
      id: "split-pairs",
      name: "Split pairs",
      description: "⌥-click opens a link next to the page, in a second window of the Space.",
    });
  });
});
