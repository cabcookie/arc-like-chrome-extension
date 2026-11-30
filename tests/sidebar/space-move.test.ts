// @vitest-environment happy-dom
import { flushSync } from "svelte";
import { describe, expect, it } from "vitest";
import { click, render } from "./fake-channel";
import { spaceInUse } from "./states";

// ARC-58, frames 13 and 14 of the mock-up (ARC-55): the user reorders Spaces
// by dragging a Space's dot, or with Move left and Move right in the Space
// menu. The sidebar sends moveSpace to the core and shows the order the core
// sends back. The Spaces of spaceInUse() are Work, Private and Club.

const DOT_WIDTH = 26;

async function sidebar() {
  const rendered = await render(spaceInUse());
  /** A Space's dot; its box is 26 px wide at the left edge, as the page has no layout. */
  const dot = (name: string) => {
    const element = rendered.$(`nav .space[title='${name}']`);
    if (!element) throw new Error(`No dot ${name}`);
    element.getBoundingClientRect = () => ({ x: 0, y: 600, top: 600, left: 0, bottom: 626, right: DOT_WIDTH, width: DOT_WIDTH, height: 26, toJSON: () => ({}) });
    return element;
  };
  const items = () => rendered.$$("[role=menu] [role=menuitem]");
  const item = (label: string) => items().find((i) => i.textContent === label);
  const menuFor = (name: string) => {
    dot(name).dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: 100, clientY: 600 }));
    flushSync();
  };
  return { ...rendered, dot, items, item, menuFor };
}

/** Sends a drag event to an element, `x` pixels right of its left edge, and returns whether the page took it. */
function drag(element: Element, type: string, x = 0): boolean {
  const event = new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x });
  element.dispatchEvent(event);
  flushSync();
  return event.defaultPrevented;
}

const LEFT = 5;
const RIGHT = 21;

describe("Move left and Move right in the Space menu (frame 14)", () => {
  it("follow Edit Space… and Import bookmark folder… below a line, before the line and Delete Space…", async () => {
    const { $$, items, menuFor } = await sidebar();

    menuFor("Private");

    expect(items().map((i) => i.textContent)).toEqual([
      "Edit Space…",
      "Import bookmark folder…",
      "Move left",
      "Move right",
      "Delete Space…",
    ]);
    expect($$("[role=menu] > *").map((e) => (e.tagName === "HR" ? "line" : e.textContent))).toEqual([
      "Edit Space…",
      "Import bookmark folder…",
      "line",
      "Move left",
      "Move right",
      "line",
      "Delete Space…",
    ]);
  });

  it("move the Space one place left or right", async () => {
    const { channel, item, menuFor } = await sidebar();

    menuFor("Private");
    click(item("Move left"));
    menuFor("Private");
    click(item("Move right"));

    expect(channel.sent).toEqual([
      { type: "moveSpace", spaceId: "private", index: 0 },
      { type: "moveSpace", spaceId: "private", index: 2 },
    ]);
  });

  it("shows Move left grey on the first Space, and it sends nothing", async () => {
    const { channel, item, menuFor } = await sidebar();

    menuFor("Work");

    expect(item("Move left")?.getAttribute("aria-disabled")).toBe("true");
    expect(item("Move right")?.getAttribute("aria-disabled")).toBeNull();
    click(item("Move left"));
    expect(channel.sent).toEqual([]);
  });

  it("shows Move right grey on the last Space, and it sends nothing", async () => {
    const { channel, item, menuFor } = await sidebar();

    menuFor("Club");

    expect(item("Move right")?.getAttribute("aria-disabled")).toBe("true");
    expect(item("Move left")?.getAttribute("aria-disabled")).toBeNull();
    click(item("Move right"));
    expect(channel.sent).toEqual([]);
  });
});

describe("the Space menu from the keyboard", () => {
  for (const [name, init] of [
    ["the menu key", { key: "ContextMenu" }],
    ["Shift+F10", { key: "F10", shiftKey: true }],
  ] as const) {
    it(`opens on a focused dot with ${name}`, async () => {
      const { $, dot, items } = await sidebar();

      dot("Club").focus();
      const event = new KeyboardEvent("keydown", { ...init, bubbles: true, cancelable: true });
      dot("Club").dispatchEvent(event);
      flushSync();

      expect(event.defaultPrevented).toBe(true);
      expect($("[role=menu]")?.getAttribute("aria-label")).toBe("Club");
      expect(items()[0]).toBe(document.activeElement);
    });
  }

  it("gives the focus back to the dot once a move closes the menu, so the next move needs no mouse", async () => {
    const { dot, item, channel } = await sidebar();

    dot("Private").focus();
    dot("Private").dispatchEvent(new KeyboardEvent("keydown", { key: "ContextMenu", bubbles: true, cancelable: true }));
    flushSync();
    click(item("Move right"));
    await new Promise((done) => setTimeout(done, 0));
    flushSync();

    expect(channel.sent).toEqual([{ type: "moveSpace", spaceId: "private", index: 2 }]);
    expect(document.activeElement).toBe(dot("Private"));
  });
});

describe("dragging a Space's dot (frame 13)", () => {
  it("lets every Space's dot be dragged, and not the plus", async () => {
    const { $$, $ } = await sidebar();

    expect($$("nav .space:not(.add)").map((d) => d.getAttribute("draggable"))).toEqual(["true", "true", "true"]);
    expect($("nav .space.add")?.getAttribute("draggable")).not.toBe("true");
  });

  it("fades the dragged dot and shows the line before the dot in whose left half it is", async () => {
    const { dot, $$ } = await sidebar();

    drag(dot("Club"), "dragstart");
    expect(drag(dot("Work"), "dragover", LEFT)).toBe(true);

    expect(dot("Club").classList).toContain("dragging");
    expect(dot("Work").classList).toContain("drop-before");
    expect($$("nav .drop-before, nav .drop-after")).toHaveLength(1);
  });

  it("shows the line after the dot in whose right half it is", async () => {
    const { dot } = await sidebar();

    drag(dot("Work"), "dragstart");
    expect(drag(dot("Private"), "dragover", RIGHT)).toBe(true);

    expect(dot("Private").classList).toContain("drop-after");
  });

  it("sends moveSpace with the Space's index once it has moved, on the drop", async () => {
    const { dot, channel, $$ } = await sidebar();

    drag(dot("Club"), "dragstart");
    drag(dot("Work"), "dragover", LEFT);
    drag(dot("Work"), "drop", LEFT);

    expect(channel.sent).toEqual([{ type: "moveSpace", spaceId: "club", index: 0 }]);
    expect($$("nav .drop-before, nav .drop-after, nav .dragging")).toEqual([]);
  });

  it("counts the place the dragged Space leaves: Work dropped after Private becomes the second", async () => {
    const { dot, channel } = await sidebar();

    drag(dot("Work"), "dragstart");
    drag(dot("Private"), "dragover", RIGHT);
    drag(dot("Private"), "drop", RIGHT);

    expect(channel.sent).toEqual([{ type: "moveSpace", spaceId: "work", index: 1 }]);
  });

  it("takes no drop where the Space would stay where it is", async () => {
    const { dot, channel, $$ } = await sidebar();

    drag(dot("Private"), "dragstart");
    expect(drag(dot("Private"), "dragover", LEFT)).toBe(false);
    expect(drag(dot("Work"), "dragover", RIGHT)).toBe(false);
    expect(drag(dot("Club"), "dragover", LEFT)).toBe(false);
    drag(dot("Club"), "drop", LEFT);

    expect($$("nav .drop-before, nav .drop-after")).toEqual([]);
    expect(channel.sent).toEqual([]);
  });

  it("takes the drop only on the Space dots: not on the plus, and not in the pinned tabs", async () => {
    const { dot, $, channel } = await sidebar();

    drag(dot("Club"), "dragstart");
    expect(drag($("nav .space.add")!, "dragover", LEFT)).toBe(false);
    expect(drag($(".tree .row")!, "dragover", 5)).toBe(false);
    expect(drag($(".tree-end")!, "dragover", 5)).toBe(false);

    expect(channel.sent).toEqual([]);
  });

  it("takes no pinned row on a dot", async () => {
    const { dot, $, channel } = await sidebar();

    drag($(".tree .row")!, "dragstart");
    expect(drag(dot("Work"), "dragover", LEFT)).toBe(false);
    drag(dot("Work"), "drop", LEFT);

    expect(dot("Work").classList).not.toContain("drop-before");
    expect(channel.sent).toEqual([]);
  });

  it("clears the line and the fade when the drag ends without a drop", async () => {
    const { dot, $$ } = await sidebar();

    drag(dot("Club"), "dragstart");
    drag(dot("Work"), "dragover", LEFT);
    drag(dot("Club"), "dragend");

    expect($$("nav .drop-before, nav .drop-after, nav .dragging")).toEqual([]);
  });
});
