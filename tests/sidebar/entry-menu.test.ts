// @vitest-environment happy-dom
import { flushSync } from "svelte";
import { describe, expect, it } from "vitest";
import { click, render, settle } from "./fake-channel";
import { press } from "./mount";
import { spaceInUse } from "./states";

// ARC-72, frame 20 and choice 21 of the mock-up approved in ARC-70: a pinned
// tab's menu, with Rename (F2) and Edit pinned tab…, on a right-click, the
// menu key or Shift+F10. Pinned tabs get no ⋯ button.

const item = (target: HTMLElement, id: string) => {
  const element = target.querySelector<HTMLElement>(`[role='treeitem'][data-id='${id}']`);
  if (!element) throw new Error(`No tree item ${id}`);
  return element;
};
const row = (target: HTMLElement, id: string) => item(target, id).querySelector<HTMLElement>(":scope > .row")!;

function rightClick(element: Element, clientX = 30, clientY = 50): MouseEvent {
  const event = new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX, clientY });
  element.dispatchEvent(event);
  flushSync();
  return event;
}

async function sidebar() {
  const rendered = await render(spaceInUse());
  const menuItems = () => rendered.$$("[role=menu] [role=menuitem]");
  const menuItem = (label: string) => menuItems().find((i) => i.firstChild?.textContent === label);
  return { ...rendered, menuItems, menuItem };
}

describe("a pinned tab's menu", () => {
  it("opens on a right-click, instead of Firefox's menu and the folder menu, where the pointer is", async () => {
    const { target, $, menuItems, channel } = await sidebar();

    const event = rightClick(row(target, "calendar"), 48, 96);

    expect(event.defaultPrevented).toBe(true);
    expect(menuItems().map((i) => i.firstChild?.textContent)).toEqual(["Rename", "Edit pinned tab…"]);
    expect($("[role=menu]")?.getAttribute("aria-label")).toBe("Calendar");
    expect($("[role=menu]")?.style.left).toBe("48px");
    expect($("[role=menu]")?.style.top).toBe("96px");
    expect(channel.sent).toEqual([]);
  });

  it("shows F2 as Rename's hint, grey at the item's end", async () => {
    const { target, menuItem } = await sidebar();

    rightClick(row(target, "calendar"));

    const rename = menuItem("Rename");
    expect(rename?.querySelector(".shortcut")?.textContent).toBe("F2");
    expect(rename?.getAttribute("aria-keyshortcuts")).toBe("F2");
  });

  it.each([
    ["the menu key", "ContextMenu", {}],
    ["Shift+F10", "F10", { shiftKey: true }],
  ])("opens on %s on the focused row", async (_, key, modifiers) => {
    const { target, menuItems } = await sidebar();
    const calendar = item(target, "calendar");
    calendar.focus();
    await settle();

    const event = press(calendar, key, modifiers);

    expect(event.defaultPrevented).toBe(true);
    expect(menuItems()).toHaveLength(2);
  });

  it("names the pinned tab in place on Rename", async () => {
    const { target, $, menuItem } = await sidebar();
    rightClick(row(target, "calendar"));

    click(menuItem("Rename"));

    expect($("[role=menu]")).toBeNull();
    expect($<HTMLInputElement>("[data-id='calendar'] input.inline-field")?.value).toBe("Calendar");
  });

  it("opens the Edit pinned tab card on Edit pinned tab…, with the bookmark's name and address", async () => {
    const { target, $, menuItem } = await sidebar();
    rightClick(row(target, "bugzilla"));

    click(menuItem("Edit pinned tab…"));

    expect($("[role=dialog] h2")?.textContent).toBe("Edit pinned tab");
    expect($<HTMLInputElement>("[role=dialog] input[aria-label='Name']")?.value).toBe("Bugzilla");
    expect($<HTMLInputElement>("[role=dialog] input[aria-label='Address']")?.value).toBe("https://bugzilla.example/");
  });

  it("is not offered by a ⋯ button: a pinned tab's row shows no such button", async () => {
    const { target } = await sidebar();

    for (const id of ["mail", "calendar", "mdn", "bugzilla"]) {
      const titles = [...row(target, id).querySelectorAll("button")].map((b) => b.getAttribute("title"));
      expect(titles.every((title) => title === "Close tab" || title === "Back to the pinned page")).toBe(true);
    }
  });
});
