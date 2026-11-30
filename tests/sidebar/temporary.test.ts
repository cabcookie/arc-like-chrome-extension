// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { click, render } from "./fake-channel";
import { spaceInUse, temporaryTabActive } from "./states";

// ARC-33, frames 1 and 5: the temporary tabs below the line.
describe("the temporary tabs", () => {
  it("are listed newest first under \"New tab\", labelled \"Temporary tabs\"", async () => {
    const { $, $$ } = await render(spaceInUse());

    expect($(".new-tab")?.textContent).toBe("New tab⌘T");
    expect($("ul[aria-label='Temporary tabs']")).not.toBeNull();
    expect($$("ul[aria-label='Temporary tabs'] .title").map((title) => title.textContent)).toEqual([
      "Search results: container tabs",
      "Release notes 161.0",
      "Pull request #7",
    ]);
  });

  it("show the shortcut as Ctrl+T outside the Mac", async () => {
    const { $ } = await render(spaceInUse(), { mac: false });

    expect($(".new-tab .hint")?.textContent).toBe("Ctrl+T");
  });

  it("open a new temporary tab with \"New tab\"", async () => {
    const { $, channel } = await render(spaceInUse());

    click($(".new-tab"));

    expect(channel.sent).toEqual([{ type: "openTemporaryTab" }]);
  });

  it("show a tab on a click, and close it with its close button", async () => {
    const { $, channel } = await render(spaceInUse());

    click($("[data-tab='22'] > .row"));
    click($("[data-tab='21'] button[title='Close tab']"));

    expect(channel.sent).toEqual([
      { type: "focusTemporaryTab", tabId: 22 },
      { type: "closeTemporaryTab", tabId: 21 },
    ]);
  });

  it("highlight the tab the user looks at", async () => {
    const { $ } = await render(temporaryTabActive());

    expect($("[data-tab='31'] > .row")?.classList).toContain("active");
    expect($("[data-tab='23'] > .row")?.classList).not.toContain("active");
  });

  it("leave a favicon from the web unloaded, and show the title's first letter", async () => {
    const { $ } = await render(spaceInUse());

    expect($("[data-tab='23'] img")).toBeNull();
    expect($("[data-tab='23'] .favicon")?.textContent).toBe("S");
  });
});
