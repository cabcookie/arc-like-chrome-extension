import { describe, expect, it } from "vitest";
import { checkRestarted } from "./restart";

// The pure part of the harness's reloadExtension() (ARC-83): it compares the
// background script's performance.timeOrigin before and after the reload,
// and a test that relies on a restart fails loudly when there was none.
describe("the harness's restart check", () => {
  it("accepts a background script that started after the one before", () => {
    expect(() => checkRestarted(1000, 1250)).not.toThrow();
  });

  it("fails when the background script kept its start time", () => {
    expect(() => checkRestarted(1000, 1000)).toThrow(/did not restart/);
  });

  it("fails when the background script reports no start time", () => {
    expect(() => checkRestarted(1000, undefined)).toThrow(/did not restart/);
  });
});
