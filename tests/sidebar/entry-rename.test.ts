// @vitest-environment happy-dom
import { flushSync } from "svelte";
import { describe, expect, it } from "vitest";
import type { SidebarState } from "../../src/core/sidebar/state";
import { click, render, settle } from "./fake-channel";
import { press } from "./mount";
import { spaceInUse } from "./states";

// ARC-72, frame 19 and choice 20 of the mock-up approved in ARC-70: a
// double-click on a pinned tab, or F2 on the focused row, names it in place
// with frame 9's field. One click still opens the tab at once.

const item = (target: HTMLElement, id: string) => {
  const element = target.querySelector<HTMLElement>(`[role='treeitem'][data-id='${id}']`);
  if (!element) throw new Error(`No tree item ${id}`);
  return element;
};
const row = (target: HTMLElement, id: string) => item(target, id).querySelector<HTMLElement>(":scope > .row")!;

/** A double-click as Firefox sends it: two clicks, then the double-click. */
function doubleClick(element: HTMLElement): void {
  element.click();
  element.click();
  element.dispatchEvent(new MouseEvent("dblclick", { bubbles: true, cancelable: true, detail: 2 }));
  flushSync();
}

async function sidebar(state: SidebarState = spaceInUse()) {
  const rendered = await render(state);
  const field = () => rendered.$<HTMLInputElement>("input.inline-field");
  return { ...rendered, field };
}

describe("renaming a pinned tab in place", () => {
  it("opens the tab at once on one click, with no wait for a second one", async () => {
    const { target, channel, field } = await sidebar();

    click(row(target, "calendar"));

    expect(channel.sent).toEqual([{ type: "openEntry", entryId: "calendar" }]);
    expect(field()).toBeNull();
  });

  it("shows the field in the row on a double-click, labelled Pinned tab name, with the name selected", async () => {
    const { target, channel, field } = await sidebar();

    doubleClick(row(target, "calendar"));

    const input = field();
    expect(input?.closest("[data-id]")?.getAttribute("data-id")).toBe("calendar");
    expect(input?.getAttribute("aria-label")).toBe("Pinned tab name");
    expect(input?.value).toBe("Calendar");
    expect(document.activeElement).toBe(input);
    expect([input?.selectionStart, input?.selectionEnd]).toEqual([0, "Calendar".length]);
    expect(channel.sent.every((request) => request.type === "openEntry")).toBe(true);
  });

  it("starts the same field on F2 on the focused row", async () => {
    const { target, field } = await sidebar();
    const calendar = item(target, "calendar");
    calendar.focus();
    await settle();

    const event = press(calendar, "F2");

    expect(event.defaultPrevented).toBe(true);
    expect(field()?.value).toBe("Calendar");
  });

  it("keeps the new name on Enter, as the bookmark's title", async () => {
    const { target, channel, field } = await sidebar();
    press(item(target, "calendar"), "F2");

    field()!.value = "  Week  ";
    press(field(), "Enter");

    expect(channel.sent).toEqual([{ type: "editEntry", id: "calendar", title: "Week" }]);
    expect(field()).toBeNull();
  });

  it.each([
    ["Esc", "Week", "Escape"],
    ["an empty name", "   ", "Enter"],
    ["the same name", "Calendar", "Enter"],
  ])("keeps the old name on %s", async (_, typed, key) => {
    const { target, channel, field } = await sidebar();
    press(item(target, "calendar"), "F2");

    field()!.value = typed;
    press(field(), key);

    expect(channel.sent).toEqual([]);
    expect(field()).toBeNull();
  });

  it("shows the bookmark's name for a drifted tab, not its page's title", async () => {
    const { target, field } = await sidebar();

    press(item(target, "bugzilla"), "F2");

    expect(field()?.value).toBe("Bugzilla");
  });

  it("gives the focus back to the row once the name is kept", async () => {
    const { target, field } = await sidebar();
    press(item(target, "calendar"), "F2");

    field()!.value = "Week";
    press(field(), "Enter");
    await settle();

    expect(document.activeElement).toBe(item(target, "calendar"));
  });
});

describe("renaming a folder by a double-click", () => {
  it("shows the folder's field and leaves the folder as it was, open or closed", async () => {
    const { target, channel, field } = await sidebar();
    const addon = row(target, "addon");

    // The first click closes the folder, the core says so, the second opens it again.
    addon.click();
    flushSync();
    channel.push({ ...spaceInUse(), collapsed: ["team", "addon"] });
    addon.click();
    flushSync();
    channel.push(spaceInUse());
    addon.dispatchEvent(new MouseEvent("dblclick", { bubbles: true, cancelable: true, detail: 2 }));
    flushSync();

    expect(channel.sent).toEqual([
      { type: "setFolderOpen", folderId: "addon", open: false },
      { type: "setFolderOpen", folderId: "addon", open: true },
    ]);
    expect(field()?.getAttribute("aria-label")).toBe("Folder name");
    expect(field()?.value).toBe("Add-on project");
  });

  it("renames the folder on Enter", async () => {
    const { target, channel, field } = await sidebar();
    row(target, "team").dispatchEvent(new MouseEvent("dblclick", { bubbles: true, cancelable: true, detail: 2 }));
    flushSync();

    field()!.value = "People";
    press(field(), "Enter");

    expect(channel.sent).toEqual([{ type: "renameFolder", id: "team", title: "People" }]);
  });
});
