// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { click, render } from "./fake-channel";
import { spaceInUse } from "./states";

const row = (target: HTMLElement, id: string) => target.querySelector<HTMLElement>(`[data-id='${id}'] > .row`);

// ARC-33, frame 1: the active Space's pinned tabs as a tree.
describe("the pinned tabs", () => {
  it("are a tree labelled \"Pinned tabs\", under the Space's name", async () => {
    const { $ } = await render(spaceInUse());

    expect($(".space-name")?.textContent).toBe("Work");
    expect($("[role='tree']")?.getAttribute("aria-label")).toBe("Pinned tabs");
  });

  it("show folders inside folders, expanded unless collapsed", async () => {
    const { target } = await render(spaceInUse());

    expect(target.querySelector("[data-id='addon']")?.getAttribute("aria-expanded")).toBe("true");
    expect(target.querySelector("[data-id='addon'] [data-id='reading'] [data-id='api']")).not.toBeNull();
    expect(target.querySelector("[data-id='team']")?.getAttribute("aria-expanded")).toBe("false");
    expect(target.querySelector("[data-id='wiki']")).toBeNull();
  });

  it("collapse and expand a folder on a click, through the core", async () => {
    const { target, channel } = await render(spaceInUse());

    click(row(target, "addon"));
    click(row(target, "team"));

    expect(channel.sent).toEqual([
      { type: "setFolderOpen", folderId: "addon", open: false },
      { type: "setFolderOpen", folderId: "team", open: true },
    ]);
  });

  it("show an open entry with the dot and a closed one in grey", async () => {
    const { target } = await render(spaceInUse());

    expect(target.querySelector("[data-id='mail']")?.classList).toContain("open");
    expect(target.querySelector("[data-id='mail'] .open-dot")).not.toBeNull();
    expect(target.querySelector("[data-id='calendar']")?.classList).toContain("closed");
    expect(target.querySelector("[data-id='calendar'] .open-dot")).toBeNull();
  });

  it("highlight the entry whose tab the user looks at", async () => {
    const { target } = await render(spaceInUse());

    expect(row(target, "mdn")?.classList).toContain("active");
    expect(row(target, "mail")?.classList).not.toContain("active");
  });

  it("open or focus an entry's tab on a click", async () => {
    const { target, channel } = await render(spaceInUse());

    click(row(target, "calendar"));
    click(row(target, "mail"));

    expect(channel.sent).toEqual([
      { type: "openEntry", entryId: "calendar" },
      { type: "openEntry", entryId: "mail" },
    ]);
  });

  it("close an open entry's tab with its close button, and nothing else", async () => {
    const { target, channel } = await render(spaceInUse());

    expect(target.querySelector("[data-id='calendar'] button[title='Close tab']")).toBeNull();
    click(target.querySelector("[data-id='mail'] button[title='Close tab']"));

    expect(channel.sent).toEqual([{ type: "closeEntryTab", entryId: "mail" }]);
  });

  it("show a drifted entry with its tab's title in italics and the drift marker", async () => {
    const { target } = await render(spaceInUse());

    const drifted = target.querySelector("[data-id='bugzilla']");
    expect(drifted?.classList).toContain("drifted");
    expect(drifted?.querySelector(".title")?.textContent).toBe("Bugzilla 1873654 – Sidebar width");
    expect(drifted?.querySelector(".drift-marker")?.getAttribute("title")).toBe("Moved away from the pinned page");
  });

  it("take a drifted entry's tab back with its button", async () => {
    const { target, channel } = await render(spaceInUse());

    click(target.querySelector("[data-id='bugzilla'] button[title='Back to the pinned page']"));

    expect(channel.sent).toEqual([{ type: "takeBackEntry", entryId: "bugzilla" }]);
  });

  it("show a favicon only when it is an image the tab itself holds, and the title's first letter otherwise", async () => {
    const { target } = await render(spaceInUse());

    expect(target.querySelector<HTMLImageElement>("[data-id='mdn'] img.favicon")?.src).toBe("data:image/png;base64,AAAA");
    expect(target.querySelector("[data-id='mail'] .favicon")?.textContent).toBe("M");
  });
});
