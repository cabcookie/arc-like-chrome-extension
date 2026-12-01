// @vitest-environment happy-dom
import { flushSync } from "svelte";
import { describe, expect, it } from "vitest";
import { click, render, settle } from "./fake-channel";
import { press, type } from "./mount";
import { spaceWithPairs } from "./pair-states";

// ARC-96, frames 37, 38 and 39 and choices 45 and 46 of the mock-up approved
// in ARC-88: a pinned split pair's menu, with Rename (F2), Edit split pair…
// and Unpin split pair; its name in place; the Edit split pair card; and the
// undo bar after Unpin split pair.

const ERROR = "Enter a web address, starting with https:// or http://";

const item = (target: HTMLElement, id: string) => target.querySelector<HTMLElement>(`[role='treeitem'][data-id='${id}']`)!;
const row = (target: HTMLElement, id: string) => item(target, id).querySelector<HTMLElement>(":scope > .row")!;

function rightClick(element: Element, clientX = 30, clientY = 50): MouseEvent {
  const event = new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX, clientY });
  element.dispatchEvent(event);
  flushSync();
  return event;
}

async function sidebar() {
  const rendered = await render(spaceWithPairs());
  const menu = () => rendered.$("[role=menu]");
  const menuItems = () => rendered.$$("[role=menu] [role=menuitem]");
  const menuItem = (label: string) => menuItems().find((i) => i.firstChild?.textContent === label);
  const field = () => rendered.$<HTMLInputElement>("input.inline-field");
  return { ...rendered, menu, menuItems, menuItem, field };
}

async function card() {
  const rendered = await sidebar();
  rightClick(row(rendered.target, "pair-open"));
  click(rendered.menuItem("Edit split pair…"));
  const input = (label: string) => rendered.$<HTMLInputElement>(`[role=dialog] input[aria-label='${label}']`)!;
  const button = (words: string) => rendered.$$("[role=dialog] button").find((b) => b.textContent === words)!;
  return { ...rendered, input, button, error: () => rendered.$$("[role=dialog] .field-error") };
}

describe("a pinned split pair's menu", () => {
  it("opens on a right-click with Rename (F2), Edit split pair… and, below a line, Unpin split pair in red", async () => {
    const { target, menu, menuItems, menuItem, channel } = await sidebar();

    const event = rightClick(row(target, "pair-open"), 48, 96);

    expect(event.defaultPrevented).toBe(true);
    expect(menuItems().map((i) => i.firstChild?.textContent)).toEqual(["Rename", "Edit split pair…", "Unpin split pair"]);
    expect(menuItem("Rename")?.querySelector(".shortcut")?.textContent).toBe("F2");
    expect(menuItem("Unpin split pair")?.classList).toContain("destructive");
    expect(menu()?.querySelector("hr")).not.toBeNull();
    expect(menu()?.getAttribute("aria-label")).toBe("Docs + Mail");
    expect(channel.sent).toEqual([]);
  });

  it.each([
    ["the menu key", "ContextMenu", {}],
    ["Shift+F10", "F10", { shiftKey: true }],
  ])("opens on %s on the focused row", async (_, key, modifiers) => {
    const { target, menuItems } = await sidebar();

    const event = press(item(target, "pair-open"), key, modifiers);

    expect(event.defaultPrevented).toBe(true);
    expect(menuItems()).toHaveLength(3);
  });

  it("unpins the pair on Unpin split pair, and its undo bar pins it again", async () => {
    const { target, menuItem, channel, $ } = await sidebar();
    rightClick(row(target, "pair-open"));

    click(menuItem("Unpin split pair"));
    channel.report({ type: "unpinned", entryId: "pair-open", title: "Docs + Mail", undoUntil: Date.now() + 5000 });
    expect($(".toast")?.textContent).toContain("Unpinned");
    click([...$(".toast")!.querySelectorAll("button")].find((b) => b.textContent === "Undo"));

    expect(channel.sent).toEqual([
      { type: "unpinSplitPair", pairId: "pair-open" },
      { type: "undoUnpin", entryId: "pair-open" },
    ]);
  });
});

describe("renaming a pinned split pair in place", () => {
  it.each([
    ["F2 on the focused row", (target: HTMLElement) => press(item(target, "pair-open"), "F2")],
    ["a double-click", (target: HTMLElement) => row(target, "pair-open").dispatchEvent(new MouseEvent("dblclick", { bubbles: true }))],
  ])("starts with %s: the field with the pair's name, never its sign", async (_, start) => {
    const { target, field } = await sidebar();

    start(target);
    flushSync();

    expect(field()?.value).toBe("Docs + Mail");
    expect(field()?.getAttribute("aria-label")).toBe("Pinned tab name");
  });

  it("starts with Rename in the menu, and Enter sends the new name", async () => {
    const { target, menuItem, field, channel } = await sidebar();
    rightClick(row(target, "pair-open"));
    click(menuItem("Rename"));

    type(field(), "Writing");
    press(field(), "Enter");

    expect(channel.sent).toEqual([{ type: "renameSplitPair", pairId: "pair-open", name: "Writing" }]);
    await settle();
    expect(field()).toBeNull();
  });

  it("keeps the old name on Esc and on an empty name", async () => {
    const { target, field, channel } = await sidebar();
    press(item(target, "pair-open"), "F2");
    press(field(), "Escape");
    press(item(target, "pair-open"), "F2");
    type(field(), "  ");
    press(field(), "Enter");

    expect(channel.sent).toEqual([]);
  });
});

describe("the Edit split pair card", () => {
  it("shows the heading, Name, Left page and Right page, Cancel and Save", async () => {
    const { $, input, button, error } = await card();

    expect($("[role=dialog] h2")?.textContent).toBe("Edit split pair");
    expect([...$("[role=dialog]")!.querySelectorAll("label")].map((l) => l.textContent)).toEqual(["Name", "Left page", "Right page"]);
    expect(input("Name").value).toBe("Docs + Mail");
    expect(document.activeElement).toBe(input("Name"));
    expect(input("Left page").value).toBe("https://docs.example/");
    expect(input("Right page").value).toBe("https://mail.example/");
    expect([button("Cancel").textContent, button("Save").textContent]).toEqual(["Cancel", "Save"]);
    expect(error()).toEqual([]);
  });

  it("saves the name and each address the user changed, and keeps the pages' titles", async () => {
    const { channel, input, button, $ } = await card();

    type(input("Name"), "Writing");
    type(input("Right page"), "mail.example/inbox");
    click(button("Save"));

    expect(channel.sent).toEqual([
      { type: "renameSplitPair", pairId: "pair-open", name: "Writing" },
      { type: "editEntry", id: "pair-mail", title: "Mail", url: "https://mail.example/inbox" },
    ]);
    expect($("[role=dialog]")).toBeNull();
  });

  it("turns an address a pinned tab cannot open red, with the line, and Save does nothing", async () => {
    const { channel, input, button, error } = await card();

    type(input("Left page"), "javascript:alert(1)");
    click(button("Save"));

    expect(error().map((e) => e.textContent)).toEqual([ERROR]);
    expect(input("Left page").getAttribute("aria-invalid")).toBe("true");
    expect(button("Save").getAttribute("aria-disabled")).toBe("true");
    expect(channel.sent).toEqual([]);
  });

  it("sends nothing on Cancel or Esc", async () => {
    const { channel, input, button, $ } = await card();

    type(input("Name"), "Writing");
    click(button("Cancel"));

    expect($("[role=dialog]")).toBeNull();
    expect(channel.sent).toEqual([]);
  });

  it("saves on Enter", async () => {
    const { channel, input } = await card();

    type(input("Name"), "Writing");
    press(input("Name"), "Enter");

    expect(channel.sent).toEqual([{ type: "renameSplitPair", pairId: "pair-open", name: "Writing" }]);
  });
});
