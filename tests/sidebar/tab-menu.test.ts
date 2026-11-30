// @vitest-environment happy-dom
import { flushSync } from "svelte";
import { describe, expect, it } from "vitest";
import { click, render, settle } from "./fake-channel";
import { press } from "./mount";
import { spaceInUse } from "./states";

// ARC-73, frame 25 and choice 25 of the mock-up approved in ARC-70: a
// temporary tab's menu, with one item, Pin tab, on a right-click, the menu
// key or Shift+F10. Pin tab pins the tab at the end of the active Space's
// pinned tabs: the sidebar sends pinTab without a place.

const tabRow = (target: HTMLElement, tabId: number) => {
  const element = target.querySelector<HTMLElement>(`[data-tab='${tabId}'] > .row`);
  if (!element) throw new Error(`No temporary tab ${tabId}`);
  return element;
};

function rightClick(element: Element, clientX = 30, clientY = 50): MouseEvent {
  const event = new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX, clientY });
  element.dispatchEvent(event);
  flushSync();
  return event;
}

async function sidebar() {
  const rendered = await render(spaceInUse());
  const menuItems = () => rendered.$$("[role=menu] [role=menuitem]");
  return { ...rendered, menuItems };
}

describe("a temporary tab's menu", () => {
  it("opens on a right-click, instead of Firefox's menu, where the pointer is, with one item: Pin tab", async () => {
    const { target, $, menuItems, channel } = await sidebar();

    const event = rightClick(tabRow(target, 22), 48, 300);

    expect(event.defaultPrevented).toBe(true);
    expect(menuItems().map((i) => i.firstChild?.textContent)).toEqual(["Pin tab"]);
    expect($("[role=menu]")?.getAttribute("aria-label")).toBe("Release notes 161.0");
    expect($("[role=menu]")?.style.left).toBe("48px");
    expect($("[role=menu]")?.style.top).toBe("300px");
    expect(channel.sent).toEqual([]);
  });

  it.each([
    ["the menu key", "ContextMenu", {}],
    ["Shift+F10", "F10", { shiftKey: true }],
  ])("opens on %s on the focused row", async (_, key, modifiers) => {
    const { target, menuItems } = await sidebar();
    const row = tabRow(target, 22);
    row.focus();
    await settle();

    const event = press(row, key, modifiers);

    expect(event.defaultPrevented).toBe(true);
    expect(menuItems().map((i) => i.firstChild?.textContent)).toEqual(["Pin tab"]);
  });

  it("pins the tab at the end of the active Space on Pin tab, and closes", async () => {
    const { target, $, menuItems, channel } = await sidebar();
    rightClick(tabRow(target, 22));

    click(menuItems()[0]);

    expect(channel.sent).toEqual([{ type: "pinTab", tabId: 22 }]);
    expect($("[role=menu]")).toBeNull();
  });

  it("pins nothing when the menu closes with Esc", async () => {
    const { target, $, channel } = await sidebar();
    rightClick(tabRow(target, 22));

    press($("[role=menu]")!, "Escape");

    expect($("[role=menu]")).toBeNull();
    expect(channel.sent).toEqual([]);
  });
});
