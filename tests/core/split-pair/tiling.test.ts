import { describe, expect, it } from "vitest";
import { planSplit, type ScreenArea } from "../../../src/core/split-pair/tiling";

// ARC-85: the two windows of a split pair share the available area of the
// screen the clicked window is on, half each, the clicked window on the left.
const LAPTOP: ScreenArea = { left: 0, top: 25, width: 1440, height: 875 };

describe("tiling a new split pair", () => {
  it("puts the clicked window on the left half and the new one on the right half of one screen", () => {
    expect(planSplit([], 7, LAPTOP)).toEqual({
      open: "window",
      window: { left: 720, top: 25, width: 720, height: 875 },
      place: [{ windowId: 7, bounds: { left: 0, top: 25, width: 720, height: 875 } }],
    });
  });

  it("tiles on a second screen at its own offset", () => {
    const right: ScreenArea = { left: 1440, top: -200, width: 2560, height: 1415 };

    expect(planSplit([], 7, right)).toEqual({
      open: "window",
      window: { left: 2720, top: -200, width: 1280, height: 1415 },
      place: [{ windowId: 7, bounds: { left: 1440, top: -200, width: 1280, height: 1415 } }],
    });
  });

  it("gives the odd pixel of an odd width to the right half", () => {
    const plan = planSplit([], 7, { left: 0, top: 0, width: 1921, height: 1080 });

    expect(plan.open === "window" && plan.window).toEqual({ left: 960, top: 0, width: 961, height: 1080 });
    expect(plan.place[0]!.bounds.width).toBe(960);
  });
});

describe("tiling a split pair that already exists", () => {
  const pairs = [{ left: 7, right: 9 }];

  it("opens the link in the pair's right window when the left one was clicked, and tiles both again", () => {
    expect(planSplit(pairs, 7, LAPTOP)).toEqual({
      open: "tab",
      windowId: 9,
      place: [
        { windowId: 7, bounds: { left: 0, top: 25, width: 720, height: 875 } },
        { windowId: 9, bounds: { left: 720, top: 25, width: 720, height: 875 } },
      ],
    });
  });

  it("opens the link in the pair's left window when the right one was clicked, and keeps each on its side", () => {
    expect(planSplit(pairs, 9, LAPTOP)).toEqual({
      open: "tab",
      windowId: 7,
      place: [
        { windowId: 7, bounds: { left: 0, top: 25, width: 720, height: 875 } },
        { windowId: 9, bounds: { left: 720, top: 25, width: 720, height: 875 } },
      ],
    });
  });

  it("starts a new pair for a window outside every pair", () => {
    expect(planSplit(pairs, 11, LAPTOP).open).toBe("window");
  });
});
