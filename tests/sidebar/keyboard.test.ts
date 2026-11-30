// @vitest-environment happy-dom
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { SidebarState } from "../../src/core/sidebar/state";
import { click, render, settle } from "./fake-channel";
import { press } from "./mount";
import { spaceInUse } from "./states";

// ARC-61, frame 17 and choice 19 of the mock-up (ARC-55): the pinned tabs are
// a tree the keyboard moves through, and ⌥ with the arrow keys moves the
// focused row, with the same move a drop sends (ARC-45).

/** The tree item of a node: it takes the focus, and its row shows the ring. */
const item = (target: HTMLElement, id: string) => {
  const element = target.querySelector<HTMLElement>(`[role='treeitem'][data-id='${id}']`);
  if (!element) throw new Error(`No tree item ${id}`);
  return element;
};

const focused = () => (document.activeElement as HTMLElement | null)?.dataset.id;
const alt = { altKey: true };

/** The state the core sends once it has reordered the Space's top level. */
function reordered(state: SidebarState, order: string[]): SidebarState {
  const byId = new Map(state.pinned.children.map((child) => [child.id, child]));
  return { ...state, pinned: { ...state.pinned, children: order.map((id) => byId.get(id)!) } };
}

/** Frame 1 with an entry "Notes" after the collapsed folder "Team". */
function withNotesAfterTeam(): SidebarState {
  const state = spaceInUse();
  const notes = { kind: "entry" as const, id: "notes", title: "Notes", url: "https://notes.example/", open: false, drifted: false };
  return { ...state, pinned: { ...state.pinned, children: [...state.pinned.children, notes] } };
}

describe("the tree", () => {
  it("has one tab stop: the first row, until another row takes the focus", async () => {
    const { target, $$ } = await render(spaceInUse());

    const stops = () => $$("[role='treeitem']").filter((element) => element.getAttribute("tabindex") === "0");
    expect(stops().map((element) => element.dataset.id)).toEqual(["mail"]);

    item(target, "issues").focus();
    await settle();
    expect(stops().map((element) => element.dataset.id)).toEqual(["issues"]);
  });

  it("moves the focus down and up between the rows on screen with ↓ and ↑", async () => {
    const { target } = await render(spaceInUse());

    item(target, "calendar").focus();
    press(document.activeElement, "ArrowDown");
    expect(focused()).toBe("addon");
    press(document.activeElement, "ArrowDown");
    expect(focused()).toBe("mdn");
    press(document.activeElement, "ArrowUp");
    press(document.activeElement, "ArrowUp");
    press(document.activeElement, "ArrowUp");
    expect(focused()).toBe("mail");
    press(document.activeElement, "ArrowUp");
    expect(focused()).toBe("mail");

    item(target, "api").focus();
    press(document.activeElement, "ArrowDown");
    expect(focused()).toBe("team");
    const last = press(document.activeElement, "ArrowDown");
    expect(focused()).toBe("team");
    expect(last.defaultPrevented).toBe(true);
  });

  it("opens a collapsed folder with → and closes an open one with ←, through the core", async () => {
    const { target, channel } = await render(spaceInUse());

    press(item(target, "team"), "ArrowRight");
    press(item(target, "addon"), "ArrowLeft");
    press(item(target, "addon"), "ArrowRight");
    press(item(target, "team"), "ArrowLeft");
    press(item(target, "mail"), "ArrowRight");

    expect(channel.sent).toEqual([
      { type: "setFolderOpen", folderId: "team", open: true },
      { type: "setFolderOpen", folderId: "addon", open: false },
    ]);
  });

  it("opens the pinned tab with Enter", async () => {
    const { target, channel } = await render(spaceInUse());

    press(item(target, "calendar"), "Enter");

    expect(channel.sent).toEqual([{ type: "openEntry", entryId: "calendar" }]);
  });

  it("leaves the keys of a folder's name field to the field", async () => {
    const { target, channel, $, $$ } = await render(spaceInUse());
    click($("[data-id='addon'] > .row .icon-button"));
    click($$("[role=menuitem]").find((button) => button.textContent?.includes("Rename")));
    const field = $<HTMLInputElement>("[data-id='addon'] input");
    expect(field).not.toBeNull();

    const event = press(field, "ArrowLeft", alt);
    press(field, "ArrowDown");

    expect(event.defaultPrevented).toBe(false);
    expect(channel.sent).toEqual([]);
    expect(item(target, "addon").contains(document.activeElement)).toBe(true);
  });
});

describe("moving the focused row with ⌥ and the arrow keys", () => {
  it("moves it down and up within its folder, and a screen reader hears it", async () => {
    const { target, channel, $ } = await render(spaceInUse());

    press(item(target, "mail"), "ArrowDown", alt);
    expect(channel.sent).toEqual([{ type: "movePinned", id: "mail", parentId: "folder-work", index: 1 }]);
    expect($("[role='status']")?.textContent).toBe("Moved down");

    press(item(target, "issues"), "ArrowUp", alt);
    expect(channel.sent.at(-1)).toEqual({ type: "movePinned", id: "issues", parentId: "addon", index: 0 });
    expect($("[role='status']")?.textContent).toBe("Moved up");
  });

  it("moves it into the folder right before it, at its end, and opens that folder", async () => {
    const { target, channel, $ } = await render(withNotesAfterTeam());

    press(item(target, "notes"), "ArrowRight", alt);

    expect(channel.sent).toEqual([
      { type: "movePinned", id: "notes", parentId: "team", index: 1 },
      { type: "setFolderOpen", folderId: "team", open: true },
    ]);
    expect($("[role='status']")?.textContent).toBe("Moved into “Team”");
  });

  it("moves it out of its folder, to just after that folder", async () => {
    const { target, channel, $ } = await render(spaceInUse());

    press(item(target, "api"), "ArrowLeft", alt);

    expect(channel.sent).toEqual([{ type: "movePinned", id: "api", parentId: "addon", index: 3 }]);
    expect($("[role='status']")?.textContent).toBe("Moved out of “Reading”");
  });

  it("sends nothing and says nothing where the row cannot move", async () => {
    const { target, channel, $ } = await render(spaceInUse());

    press(item(target, "mail"), "ArrowUp", alt);
    press(item(target, "mail"), "ArrowLeft", alt);
    press(item(target, "calendar"), "ArrowRight", alt);
    press(item(target, "team"), "ArrowDown", alt);

    expect(channel.sent).toEqual([]);
    expect($("[role='status']")?.textContent).toBe("");
  });

  it("takes ⌥← and ⌥→ from Firefox, which would go back or forward, even where the row cannot move", async () => {
    const { target } = await render(spaceInUse());

    expect(press(item(target, "mail"), "ArrowLeft", alt).defaultPrevented).toBe(true);
    expect(press(item(target, "calendar"), "ArrowRight", alt).defaultPrevented).toBe(true);
  });

  it("leaves Firefox the keys with other modifiers held", async () => {
    const { target, channel } = await render(spaceInUse());

    const shifted = press(item(target, "mail"), "ArrowDown", { altKey: true, shiftKey: true });
    const accel = press(item(target, "mail"), "ArrowLeft", { altKey: true, ctrlKey: true });

    expect([shifted.defaultPrevented, accel.defaultPrevented]).toEqual([false, false]);
    expect(channel.sent).toEqual([]);
  });

  it("keeps the focus on the moved row once the core sends the new tree", async () => {
    const { target, channel } = await render(spaceInUse());
    item(target, "mail").focus();

    press(document.activeElement, "ArrowDown", alt);
    channel.push(reordered(spaceInUse(), ["calendar", "mail", "addon", "team"]));
    await settle();

    expect(focused()).toBe("mail");
    expect(item(target, "mail").getAttribute("tabindex")).toBe("0");
  });

  it("says the same words again on a second move the same way", async () => {
    const { target, $ } = await render(spaceInUse());
    press(item(target, "mail"), "ArrowDown", alt);
    const first = $("[role='status']")?.firstChild;

    press(item(target, "mail"), "ArrowDown", alt);

    expect($("[role='status']")?.textContent).toBe("Moved down");
    expect($("[role='status']")?.firstChild).not.toBe(first);
  });
});

describe("the look", () => {
  const css = () => readFileSync("src/entrypoints/sidepanel/sidebar.css", "utf8");

  it("rings the focused row with 2 px in the accent colour, inside the row, only while the keyboard has the focus", () => {
    const rule = /\[role="treeitem"\]:focus-visible\s*>\s*\.row\s*\{[^}]*\}/.exec(css())?.[0] ?? "";
    expect(rule).toMatch(/box-shadow:\s*inset 0 0 0 2px var\(--accent\)/);
    expect(css()).toMatch(/\[role="treeitem"\]:focus\s*\{[^}]*outline:\s*none/);
  });

  it("never shows the words a screen reader hears", async () => {
    const { $ } = await render(spaceInUse());

    expect($("[role='status']")?.classList).toContain("visually-hidden");
    const rule = /\.visually-hidden\s*\{[^}]*\}/.exec(css())?.[0] ?? "";
    expect(rule).toMatch(/position:\s*absolute/);
    expect(rule).toMatch(/clip-path:\s*inset\(50%\)/);
  });
});
