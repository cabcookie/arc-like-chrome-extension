// @vitest-environment happy-dom
import { flushSync } from "svelte";
import { describe, expect, it } from "vitest";
import { dropMove } from "../../src/entrypoints/sidepanel/drop";
import { keyboardMove, visibleRows } from "../../src/entrypoints/sidepanel/keyboard-move";
import { render } from "./fake-channel";
import { press } from "./mount";
import { spaceWithPairs } from "./pair-states";

// ARC-96, choice 40 of the mock-up approved in ARC-88: a pinned split pair
// sits among the pinned tabs and moves like one, by a drag or by ⌥ and the
// arrow keys, and takes no drop into it. Its pages are no rows of their own.

const tree = () => spaceWithPairs().pinned;
const none = new Set<string>();

const item = (target: HTMLElement, id: string) => target.querySelector<HTMLElement>(`[role='treeitem'][data-id='${id}']`)!;

describe("a pinned split pair moved by keyboard", () => {
  it("is one row on screen: its pages are none", () => {
    const rows = visibleRows(tree(), none);

    expect(rows).toContain("pair-open");
    expect(rows).not.toContain("pair-docs");
    expect(rows).not.toContain("pair-mail");
  });

  it("moves up and down as one row with ⌥↑ and ⌥↓", () => {
    expect(keyboardMove(tree(), none, "pair-open", "up")?.move).toEqual({ id: "pair-open", parentId: "folder-work", index: 0 });
    expect(keyboardMove(tree(), none, "pair-open", "down")?.move).toEqual({ id: "pair-open", parentId: "folder-work", index: 2 });
  });

  it("moves into the folder before it with ⌥→, as a pinned tab does", () => {
    expect(keyboardMove(tree(), none, "pair-closed", "into")?.move).toMatchObject({ id: "pair-closed" });
  });

  it("takes no row into it with ⌥→", () => {
    expect(keyboardMove(tree(), none, "calendar", "into")).toBeUndefined();
  });

  it("takes no drop into it", () => {
    expect(dropMove(tree(), "mail", "pair-open", "into")).toBeUndefined();
  });

  it("does not open or close with → and ←", async () => {
    const { target, channel } = await render(spaceWithPairs());

    press(item(target, "pair-open"), "ArrowRight");
    press(item(target, "pair-open"), "ArrowLeft");

    expect(channel.sent).toEqual([]);
  });

  it("sends the move of ⌥↓ to the core", async () => {
    const { target, channel } = await render(spaceWithPairs());

    press(item(target, "pair-open"), "ArrowDown", { altKey: true });

    expect(channel.sent[0]).toEqual({ type: "movePinned", id: "pair-open", parentId: "folder-work", index: 2 });
  });

  it("is dragged like a pinned tab, and a row dragged over it lands before or after it", async () => {
    const { target, channel } = await render(spaceWithPairs());
    const row = (id: string) => {
      const element = item(target, id).querySelector<HTMLElement>(":scope > .row")!;
      element.getBoundingClientRect = () => ({ x: 0, y: 0, top: 0, left: 0, bottom: 30, right: 288, width: 288, height: 30, toJSON: () => ({}) });
      return element;
    };
    const drag = (element: Element, type: string, y = 0) => {
      element.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, clientY: y }));
      flushSync();
    };

    drag(row("mail"), "dragstart");
    drag(row("pair-open"), "dragover", 15);
    drag(row("pair-open"), "drop", 15);

    expect(row("pair-open").getAttribute("draggable")).toBe("true");
    expect(channel.sent).toEqual([{ type: "movePinned", id: "mail", parentId: "folder-work", index: 1 }]);
  });
});
