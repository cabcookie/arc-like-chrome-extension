// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { click, render } from "./fake-channel";
import { spaceInUse } from "./states";

// ARC-33, frame 1: one dot per Space at the bottom of the sidebar.
describe("the Space icons", () => {
  it("show one dot per Space in its colour, the active one ringed, the name on hover", async () => {
    const { $, $$ } = await render(spaceInUse());

    expect($("nav")?.getAttribute("aria-label")).toBe("Spaces");
    const dots = $$("nav .space:not(.add)");
    expect(dots.map((dot) => dot.getAttribute("title"))).toEqual(["Work", "Private", "Club"]);
    expect(dots.map((dot) => dot.style.getPropertyValue("--c"))).toEqual(["#37adff", "#51cd00", "#ff9f00"]);
    expect(dots.map((dot) => dot.classList.contains("active"))).toEqual([true, false, false]);
    expect(dots[0]?.getAttribute("aria-current")).toBe("true");
  });

  it("switch Space on a click", async () => {
    const { $$, channel } = await render(spaceInUse());

    click($$("nav .space:not(.add)")[2]);

    expect(channel.sent).toEqual([{ type: "switchSpace", spaceId: "club" }]);
  });

  it("end with the plus for a new Space, which sends nothing until the New Space card is filled in", async () => {
    const { $, channel } = await render(spaceInUse());

    click($("nav .space.add[title='New Space']"));

    expect($(".dialog h2")?.textContent).toBe("New Space");
    expect(channel.sent).toEqual([]);
  });
});
