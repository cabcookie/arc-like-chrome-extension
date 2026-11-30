// @vitest-environment happy-dom
import { flushSync } from "svelte";
import { describe, expect, it } from "vitest";
import type { SidebarState } from "../../src/core/sidebar/state";
import { click, render } from "./fake-channel";
import { press, type } from "./mount";
import { spaceInUse } from "./states";

// ARC-48, frames 3, 7, 8 and 9 of the mock-up (ARC-24, ARC-35): the user
// creates, renames and deletes folders in the sidebar. The sidebar sends each
// action to the core and shows the tree the core sends back.

/** Frame 1 with an empty folder "Ideas" at the end of the pinned tabs. */
function withEmptyFolder(): SidebarState {
  const state = spaceInUse();
  const ideas = { kind: "folder" as const, id: "ideas", title: "Ideas", children: [] };
  return { ...state, pinned: { ...state.pinned, children: [...state.pinned.children, ideas] } };
}

const row = (target: HTMLElement, id: string) => target.querySelector<HTMLElement>(`[data-id='${id}'] > .row`);

/** A right-click, as Firefox sends it. */
function rightClick(element: Element | null | undefined, clientX = 30, clientY = 50): MouseEvent {
  if (!element) throw new Error("Nothing to right-click");
  const event = new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX, clientY });
  element.dispatchEvent(event);
  flushSync();
  return event;
}

async function sidebar(state = withEmptyFolder()) {
  const rendered = await render(state);
  const items = () => rendered.$$("[role=menu] [role=menuitem]").map((item) => item.textContent);
  const item = (label: string) => rendered.$$("[role=menu] [role=menuitem]").find((i) => i.textContent === label);
  const field = () => rendered.$<HTMLInputElement>("input.inline-field");
  return { ...rendered, items, item, field };
}

describe("the folder menu", () => {
  it("opens on a right-click on a folder, instead of Firefox's menu, where the pointer is", async () => {
    const { target, items, $ } = await sidebar();

    const event = rightClick(row(target, "team"), 40, 90);

    expect(event.defaultPrevented).toBe(true);
    expect(items()).toEqual(["New folder", "Rename folder", "Delete folder"]);
    expect($("[role=menu] hr")?.nextElementSibling?.classList.contains("destructive")).toBe(true);
    expect($("[role=menu]")?.style.left).toBe("40px");
    expect($("[role=menu]")?.style.top).toBe("90px");
  });

  it("opens from the ⋯ button on a folder, \"Folder actions\", without toggling the folder", async () => {
    const { target, channel, items } = await sidebar();

    const more = row(target, "team")?.querySelector<HTMLElement>("button[title='Folder actions']");
    click(more);

    expect(items()).toEqual(["New folder", "Rename folder", "Delete folder"]);
    expect(channel.sent).toEqual([]);
  });

  it("offers only New folder on a right-click elsewhere in the pinned tabs", async () => {
    const { target, items, $ } = await sidebar();

    rightClick(row(target, "calendar"));
    expect(items()).toEqual(["New folder"]);

    press($("[role=menu]"), "Escape");
    expect(items()).toEqual([]);

    rightClick($(".tree-end"));
    expect(items()).toEqual(["New folder"]);
  });

  it("offers New folder on a right-click where the pinned tabs go in an empty Space", async () => {
    const empty = spaceInUse();
    const { $, items } = await sidebar({ ...empty, pinned: { ...empty.pinned, children: [] } });

    rightClick($(".empty-state"));

    expect(items()).toEqual(["New folder"]);
  });
});

describe("a new folder", () => {
  it("is named in a field inside the folder, which opens, and Enter creates it through the core", async () => {
    const { target, channel, item, field } = await sidebar();

    rightClick(row(target, "team"));
    click(item("New folder"));

    expect(channel.sent).toEqual([{ type: "setFolderOpen", folderId: "team", open: true }]);
    expect(target.querySelector("[data-id='team']")?.getAttribute("aria-expanded")).toBe("true");
    expect(field()?.closest("[data-id='team'] > ul")).not.toBeNull();
    expect(field()?.placeholder).toBe("Folder name");
    expect(document.activeElement).toBe(field());

    type(field(), "Onboarding");
    press(field(), "Enter");

    expect(channel.sent.at(-1)).toEqual({ type: "createFolder", parentId: "team", title: "Onboarding" });
    expect(field()).toBeNull();
  });

  it("is made at the top of the Space from a right-click elsewhere", async () => {
    const { target, channel, item, field } = await sidebar();

    rightClick(row(target, "calendar"));
    click(item("New folder"));
    expect(field()?.closest("ul")?.getAttribute("role")).toBe("tree");

    type(field(), "Reading list");
    press(field(), "Enter");

    expect(channel.sent).toEqual([{ type: "createFolder", parentId: "folder-work", title: "Reading list" }]);
  });

  it("is made in an empty Space, where the pinned tabs go", async () => {
    const empty = spaceInUse();
    const { $, channel, item, field } = await sidebar({ ...empty, pinned: { ...empty.pinned, children: [] } });

    rightClick($(".empty-state"));
    click(item("New folder"));
    type(field(), "Work");
    press(field(), "Enter");

    expect(channel.sent).toEqual([{ type: "createFolder", parentId: "folder-work", title: "Work" }]);
  });

  it("is not made on Esc, or with an empty name", async () => {
    const { target, channel, item, field } = await sidebar();

    rightClick(row(target, "addon"));
    click(item("New folder"));
    type(field(), "Drafts");
    press(field(), "Escape");
    expect(field()).toBeNull();

    rightClick(row(target, "addon"));
    click(item("New folder"));
    press(field(), "Enter");
    expect(field()).toBeNull();

    expect(channel.sent).toEqual([]);
  });
});

describe("renaming a folder", () => {
  it("shows the field in the folder's row with the old name, and Enter renames it through the core", async () => {
    const { target, channel, item, field } = await sidebar();

    rightClick(row(target, "team"));
    click(item("Rename folder"));

    expect(field()?.closest("[data-id='team'] > .row")).not.toBeNull();
    expect(row(target, "team")?.querySelector(".title")).toBeNull();
    expect(field()?.value).toBe("Team");

    type(field(), "Crew");
    press(field(), "Enter");

    expect(channel.sent).toEqual([{ type: "renameFolder", id: "team", title: "Crew" }]);
    expect(row(target, "team")?.querySelector(".title")?.textContent).toBe("Team");
  });

  it("keeps the old name on Esc, or with an empty name", async () => {
    const { target, channel, item, field } = await sidebar();

    rightClick(row(target, "team"));
    click(item("Rename folder"));
    press(field(), "Escape");

    rightClick(row(target, "team"));
    click(item("Rename folder"));
    type(field(), "");
    press(field(), "Enter");

    expect(channel.sent).toEqual([]);
    expect(row(target, "team")?.querySelector(".title")?.textContent).toBe("Team");
  });

  it("does not toggle the folder on a click into the field", async () => {
    const { target, channel, item, field } = await sidebar();

    rightClick(row(target, "team"));
    click(item("Rename folder"));
    click(field());

    expect(channel.sent).toEqual([]);
  });
});

describe("deleting a folder", () => {
  it("deletes an empty folder at once, without a confirmation", async () => {
    const { target, channel, item, $ } = await sidebar();

    rightClick(row(target, "ideas"));
    click(item("Delete folder"));

    expect($(".dialog")).toBeNull();
    expect(channel.sent).toEqual([{ type: "deleteFolder", id: "ideas" }]);
  });

  it("asks first for a folder that holds pinned tabs, counting the folders inside it", async () => {
    const { target, channel, item, $, $$ } = await sidebar();

    rightClick(row(target, "addon"));
    click(item("Delete folder"));

    expect($(".dialog h2")?.textContent).toBe("Delete “Add-on project”?");
    expect($$(".dialog p").map((p) => p.textContent)).toEqual([
      "The folder holds 4 pinned tabs. They are deleted with it.",
      "Their open tabs stay open, as temporary tabs.",
    ]);
    expect($$(".dialog button").map((b) => b.textContent)).toEqual(["Cancel", "Delete folder"]);
    expect(channel.sent).toEqual([]);
  });

  it("says \"1 pinned tab\" in the singular, and leaves out the open-tab line when none is open", async () => {
    const { target, item, $$ } = await sidebar();

    rightClick(row(target, "team"));
    click(item("Delete folder"));

    expect($$(".dialog p").map((p) => p.textContent)).toEqual([
      "The folder holds 1 pinned tab. They are deleted with it.",
    ]);
  });

  it("deletes the folder with confirmed after Delete folder, and nothing after Cancel or Esc", async () => {
    const { target, channel, item, $, $$ } = await sidebar();
    const button = (label: string) => $$(".dialog button").find((b) => b.textContent === label);

    rightClick(row(target, "addon"));
    click(item("Delete folder"));
    click(button("Cancel"));
    expect($(".dialog")).toBeNull();

    rightClick(row(target, "addon"));
    click(item("Delete folder"));
    press($(".dialog"), "Escape");
    expect($(".dialog")).toBeNull();
    expect(channel.sent).toEqual([]);

    rightClick(row(target, "addon"));
    click(item("Delete folder"));
    click(button("Delete folder"));

    expect(channel.sent).toEqual([{ type: "deleteFolder", id: "addon", confirmed: true }]);
    expect($(".dialog")).toBeNull();
  });
});
