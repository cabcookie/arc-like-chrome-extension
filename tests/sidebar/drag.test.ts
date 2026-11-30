// @vitest-environment happy-dom
import { readFileSync } from "node:fs";
import { flushSync } from "svelte";
import { describe, expect, it } from "vitest";
import { render } from "./fake-channel";
import { spaceInUse } from "./states";

// ARC-45: the user drags a pinned entry or folder in the sidebar and drops it
// on another row; the sidebar sends the move to the core and shows nothing of
// its own but the drop indicator.
const ROW_HEIGHT = 30;

/** The row of a node; its box is a 30 px row at the top, as the page has no layout. */
function row(target: HTMLElement, id: string): HTMLElement {
  const element = target.querySelector<HTMLElement>(`[data-id='${id}'] > .row`);
  if (!element) throw new Error(`No row ${id}`);
  element.getBoundingClientRect = () => ({ x: 0, y: 0, top: 0, left: 0, bottom: ROW_HEIGHT, right: 288, width: 288, height: ROW_HEIGHT, toJSON: () => ({}) });
  return element;
}

/** Sends a drag event to an element, `y` pixels below its top, and returns whether the page took it. */
function drag(element: Element, type: string, y = 0): boolean {
  const event = new MouseEvent(type, { bubbles: true, cancelable: true, clientY: y });
  element.dispatchEvent(event);
  flushSync();
  return event.defaultPrevented;
}

const UPPER = 5;
const MIDDLE = 15;
const LOWER = 25;

describe("dragging a pinned entry or folder", () => {
  it("lets every entry and folder row be dragged", async () => {
    const { $$ } = await render(spaceInUse());

    const rows = $$(".tree .row");
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.filter((r) => r.getAttribute("draggable") !== "true")).toEqual([]);
  });

  it("shows a line after an entry, and moves the dragged entry there on the drop", async () => {
    const { target, channel } = await render(spaceInUse());

    drag(row(target, "mail"), "dragstart");
    expect(drag(row(target, "issues"), "dragover", LOWER)).toBe(true);

    expect(row(target, "issues").classList).toContain("drop-after");
    drag(row(target, "issues"), "drop", LOWER);

    expect(channel.sent).toEqual([{ type: "movePinned", id: "mail", parentId: "addon", index: 2 }]);
    expect(target.querySelector(".drop-after, .drop-before, .drop-into")).toBeNull();
  });

  it("shows a line before an entry, in the entry's upper half", async () => {
    const { target, channel } = await render(spaceInUse());

    drag(row(target, "calendar"), "dragstart");
    drag(row(target, "mail"), "dragover", UPPER);
    expect(row(target, "mail").classList).toContain("drop-before");
    drag(row(target, "mail"), "drop", UPPER);

    expect(channel.sent).toEqual([{ type: "movePinned", id: "calendar", parentId: "folder-work", index: 0 }]);
  });

  it("highlights a collapsed folder it drops into, moves the entry to its end and leaves it collapsed", async () => {
    const { target, channel } = await render(spaceInUse());

    drag(row(target, "mail"), "dragstart");
    drag(row(target, "team"), "dragover", MIDDLE);
    expect(row(target, "team").classList).toContain("drop-into");
    drag(row(target, "team"), "drop", MIDDLE);

    expect(channel.sent).toEqual([{ type: "movePinned", id: "mail", parentId: "team", index: 1 }]);
  });

  it("moves a folder with a drop, and never into itself or its subfolders", async () => {
    const { target, channel } = await render(spaceInUse());

    drag(row(target, "addon"), "dragstart");
    expect(drag(row(target, "reading"), "dragover", MIDDLE)).toBe(false);
    expect(drag(row(target, "api"), "dragover", LOWER)).toBe(false);
    expect(target.querySelector(".drop-after, .drop-before, .drop-into")).toBeNull();
    drag(row(target, "api"), "drop", LOWER);
    expect(channel.sent).toEqual([]);

    drag(row(target, "team"), "dragover", MIDDLE);
    drag(row(target, "team"), "drop", MIDDLE);
    expect(channel.sent).toEqual([{ type: "movePinned", id: "addon", parentId: "team", index: 1 }]);
  });

  it("does nothing on a drop outside the pinned tabs", async () => {
    const { target, channel, $ } = await render(spaceInUse());

    drag(row(target, "mail"), "dragstart");
    for (const outside of [$("[data-tab='22']"), $(".new-tab"), $("nav[aria-label='Spaces'] .space"), $(".space-name")]) {
      expect(outside).not.toBeNull();
      expect(drag(outside!, "dragover", MIDDLE)).toBe(false);
      drag(outside!, "drop", MIDDLE);
    }
    drag(row(target, "mail"), "dragend");

    expect(channel.sent).toEqual([]);
  });

  it("takes no drag that did not start on a pinned row, such as a link from a page", async () => {
    const { target, channel } = await render(spaceInUse());

    expect(drag(row(target, "team"), "dragover", MIDDLE)).toBe(false);
    drag(row(target, "team"), "drop", MIDDLE);

    expect(target.querySelector(".drop-into")).toBeNull();
    expect(channel.sent).toEqual([]);
  });

  it("clears the line when the drag leaves the row or ends", async () => {
    const { target, channel } = await render(spaceInUse());

    drag(row(target, "mail"), "dragstart");
    drag(row(target, "calendar"), "dragover", LOWER);
    drag(row(target, "calendar"), "dragleave");
    expect(target.querySelector(".drop-after")).toBeNull();

    drag(row(target, "calendar"), "dragover", LOWER);
    drag(row(target, "mail"), "dragend");
    expect(target.querySelector(".drop-after")).toBeNull();
    drag(row(target, "calendar"), "drop", LOWER);

    expect(channel.sent).toEqual([]);
  });
});

describe("the end of the pinned tabs", () => {
  /** The Space's last top-level row is an expanded folder: no row is "after" it at the top level. */
  const lastFolderExpanded = () => ({ ...spaceInUse(), collapsed: [] });

  /** The drop zone below the last row; its box is a 30 px strip, as the page has no layout. */
  function end(target: HTMLElement): HTMLElement {
    const zone = target.querySelector<HTMLElement>(".tree-end");
    if (!zone) throw new Error("No drop zone below the pinned tabs");
    return zone;
  }

  it("takes a drop below the last row, and moves the node to the end of the Space's top level", async () => {
    const { target, channel } = await render(lastFolderExpanded());

    drag(row(target, "api"), "dragstart");
    expect(drag(end(target), "dragover", MIDDLE)).toBe(true);
    expect(end(target).classList).toContain("drop-before");
    drag(end(target), "drop", MIDDLE);

    expect(channel.sent).toEqual([{ type: "movePinned", id: "api", parentId: "folder-work", index: 4 }]);
    expect(target.querySelector(".drop-before")).toBeNull();
  });

  it("counts the place a top-level node leaves, and takes nothing for the last node itself", async () => {
    const { target, channel } = await render(lastFolderExpanded());

    drag(row(target, "team"), "dragstart");
    expect(drag(end(target), "dragover", MIDDLE)).toBe(false);
    drag(end(target), "drop", MIDDLE);
    drag(row(target, "team"), "dragend");

    drag(row(target, "mail"), "dragstart");
    drag(end(target), "dragover", MIDDLE);
    drag(end(target), "drop", MIDDLE);

    expect(channel.sent).toEqual([{ type: "movePinned", id: "mail", parentId: "folder-work", index: 3 }]);
  });

  it("takes no drag that did not start on a pinned row", async () => {
    const { target, channel } = await render(lastFolderExpanded());

    expect(drag(end(target), "dragover", MIDDLE)).toBe(false);
    drag(end(target), "drop", MIDDLE);

    expect(channel.sent).toEqual([]);
  });

  it("moves a node to the end of a nested folder on a drop onto that folder", async () => {
    const { target, channel } = await render(lastFolderExpanded());

    drag(row(target, "issues"), "dragstart");
    drag(row(target, "addon"), "dragover", MIDDLE);
    drag(row(target, "addon"), "drop", MIDDLE);

    expect(channel.sent).toEqual([{ type: "movePinned", id: "issues", parentId: "addon", index: 2 }]);
  });
});

describe("the drop indicator's look", () => {
  const css = () => readFileSync("src/entrypoints/sidepanel/sidebar.css", "utf8");

  it("is a 2 px line in the accent colour before or after the row", () => {
    for (const place of ["before", "after"]) {
      const rule = new RegExp(`\\.row\\.drop-${place}::${place}\\s*\\{[^}]*\\}`).exec(css())?.[0] ?? "";
      expect(rule, place).toMatch(/height:\s*2px/);
      expect(rule, place).toMatch(/background:\s*var\(--accent\)/);
    }
  });

  it("is the same line at the top of the drop zone below the last row", () => {
    const rule = /\.tree-end\.drop-before::before\s*\{[^}]*\}/.exec(css())?.[0] ?? "";
    expect(rule).toMatch(/height:\s*2px/);
    expect(rule).toMatch(/background:\s*var\(--accent\)/);
  });

  it("highlights a folder that takes the entry as the row the user looks at", () => {
    expect(css()).toMatch(/\.row\.drop-into\s*\{[^}]*background:\s*var\(--selected\)/);
  });
});
