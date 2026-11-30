// @vitest-environment happy-dom
import { flushSync } from "svelte";
import { describe, expect, it } from "vitest";
import { render } from "./fake-channel";
import { freshInstall, spaceInUse } from "./states";

// ARC-73, choice 24 and frames 23 and 24: a temporary tab dragged into the
// pinned tabs is pinned where it lands. ARC-45's line shows the place between
// rows, a folder takes it at its end, highlighted, and below the last row it
// goes to the end of the Space. The sidebar sends pinTab; the core pins.
const ROW_HEIGHT = 30;
const UPPER = 5;
const MIDDLE = 15;

/** A row with a 30 px box at the top, as the page has no layout. */
function sized(element: HTMLElement | null): HTMLElement {
  if (!element) throw new Error("No such row");
  element.getBoundingClientRect = () => ({ x: 0, y: 0, top: 0, left: 0, bottom: ROW_HEIGHT, right: 288, width: 288, height: ROW_HEIGHT, toJSON: () => ({}) });
  return element;
}

const pinnedRow = (target: HTMLElement, id: string) => sized(target.querySelector(`[data-id='${id}'] > .row`));
const tabRow = (target: HTMLElement, tabId: number) => sized(target.querySelector(`[data-tab='${tabId}'] > .row`));

/** Sends a drag event to an element, `y` pixels below its top, and returns whether the page took it. */
function drag(element: Element, type: string, y = 0): boolean {
  const event = new MouseEvent(type, { bubbles: true, cancelable: true, clientY: y });
  element.dispatchEvent(event);
  flushSync();
  return event.defaultPrevented;
}

describe("dragging a temporary tab into the pinned tabs", () => {
  it("lets every temporary tab be dragged, and fades the dragged one", async () => {
    const { target, $$ } = await render(spaceInUse());

    const rows = $$(".tabs .row");
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.filter((r) => r.getAttribute("draggable") !== "true")).toEqual([]);

    drag(tabRow(target, 22), "dragstart");
    expect(tabRow(target, 22).classList).toContain("dragging");
    drag(tabRow(target, 22), "dragend");
    expect(tabRow(target, 22).classList).not.toContain("dragging");
  });

  it("shows ARC-45's line between two rows, and pins the tab there on the drop", async () => {
    const { target, channel } = await render(spaceInUse());

    drag(tabRow(target, 22), "dragstart");
    expect(drag(pinnedRow(target, "calendar"), "dragover", UPPER)).toBe(true);
    expect(pinnedRow(target, "calendar").classList).toContain("drop-before");
    drag(pinnedRow(target, "calendar"), "drop", UPPER);

    expect(channel.sent).toEqual([{ type: "pinTab", tabId: 22, parentId: "folder-work", index: 1 }]);
    expect(target.querySelector(".drop-after, .drop-before, .drop-into, .dragging")).toBeNull();
  });

  it("highlights a folder, pins the tab at its end, and opens the folder to show it", async () => {
    const { target, channel } = await render(spaceInUse());

    drag(tabRow(target, 22), "dragstart");
    expect(drag(pinnedRow(target, "team"), "dragover", MIDDLE)).toBe(true);
    expect(pinnedRow(target, "team").classList).toContain("drop-into");
    drag(pinnedRow(target, "team"), "drop", MIDDLE);

    expect(channel.sent).toEqual([
      { type: "pinTab", tabId: 22, parentId: "team", index: 1 },
      { type: "setFolderOpen", folderId: "team", open: true },
    ]);
  });

  it("pins the tab at the end of the Space on a drop below the last row", async () => {
    const { target, channel, $ } = await render(spaceInUse());
    const end = $(".tree-end")!;

    drag(tabRow(target, 22), "dragstart");
    expect(drag(end, "dragover", MIDDLE)).toBe(true);
    expect(end.classList).toContain("drop-before");
    drag(end, "drop", MIDDLE);

    expect(channel.sent).toEqual([{ type: "pinTab", tabId: 22, parentId: "folder-work", index: 4 }]);
  });

  it("pins the tab in a Space with nothing pinned yet, on a drop on the empty pinned tabs", async () => {
    const state = { ...freshInstall(), temporary: [{ id: 5, title: "Docs", url: "https://docs.example/", favIconUrl: undefined }] };
    const { target, channel, $ } = await render(state);
    const empty = $(".empty-state")!;

    drag(tabRow(target, 5), "dragstart");
    expect(drag(empty, "dragover", MIDDLE)).toBe(true);
    drag(empty, "drop", MIDDLE);

    expect(channel.sent).toEqual([{ type: "pinTab", tabId: 5, parentId: "folder-personal", index: 0 }]);
  });

  it("changes nothing on a drop among the temporary tabs or elsewhere outside the pinned tabs", async () => {
    const { target, channel, $ } = await render(spaceInUse());

    drag(tabRow(target, 22), "dragstart");
    for (const outside of [tabRow(target, 21), tabRow(target, 22), $(".new-tab"), $("nav[aria-label='Spaces'] .space"), $(".space-name")]) {
      expect(outside).not.toBeNull();
      expect(drag(outside!, "dragover", MIDDLE)).toBe(false);
      drag(outside!, "drop", MIDDLE);
    }
    drag(tabRow(target, 22), "dragend");

    expect(channel.sent).toEqual([]);
  });

  it("leaves the pinned tabs' own drag as it is", async () => {
    const { target, channel } = await render(spaceInUse());

    drag(pinnedRow(target, "mail"), "dragstart");
    drag(pinnedRow(target, "calendar"), "dragover", 25);
    drag(pinnedRow(target, "calendar"), "drop", 25);

    expect(channel.sent).toEqual([{ type: "movePinned", id: "mail", parentId: "folder-work", index: 1 }]);
  });
});
