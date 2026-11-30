// @vitest-environment happy-dom
import { flushSync } from "svelte";
import { describe, expect, it } from "vitest";
import type { SidebarState } from "../../src/core/sidebar/state";
import { click, render, settle } from "./fake-channel";
import { press, type } from "./mount";
import { freshInstall, spaceInUse } from "./states";

// ARC-49, frames 4 and 10 to 12 of the mock-up (ARC-24, ARC-25, ARC-35): the
// user creates, edits and deletes Spaces in the sidebar. The sidebar sends
// each action to the core and shows the state the core sends back.

/** A right-click, as Firefox sends it. */
function rightClick(element: Element | null | undefined, clientX = 100, clientY = 500): MouseEvent {
  if (!element) throw new Error("Nothing to right-click");
  const event = new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX, clientY });
  element.dispatchEvent(event);
  flushSync();
  return event;
}

async function sidebar(state: SidebarState = spaceInUse(), pinned = 0) {
  const rendered = await render(state);
  rendered.channel.answer = (request) => (request.type === "spacePinnedCount" ? pinned : undefined);
  const dot = (name: string) => rendered.$(`nav .space[title='${name}']`);
  const items = () => rendered.$$("[role=menu] [role=menuitem]");
  const item = (label: string) => items().find((i) => i.textContent === label);
  const dialog = () => rendered.$(".dialog");
  const field = () => rendered.$<HTMLInputElement>(".dialog input");
  const swatches = () => rendered.$$<HTMLButtonElement>(".dialog [role=radio]");
  const button = (label: string) => rendered.$$(".dialog .buttons button").find((b) => b.textContent === label);
  const lines = () => [...(dialog()?.querySelectorAll("p") ?? [])].map((p) => p.textContent);
  return { ...rendered, dot, items, item, dialog, field, swatches, button, lines };
}

describe("creating a Space", () => {
  it("opens the New Space card from the plus, with the first colour no other Space uses", async () => {
    const { $, dialog, field, swatches, button } = await sidebar();

    click($("nav .space.add[title='New Space']"));

    expect(dialog()?.querySelector("h2")?.textContent).toBe("New Space");
    expect(field()?.value).toBe("");
    // Work is blue, Private green and Club orange: turquoise is the first free colour.
    expect(swatches().find((s) => s.getAttribute("aria-checked") === "true")?.title).toBe("Turquoise");
    expect(button("Create Space")).toBeDefined();
    expect($("nav .space.add")?.classList.contains("pressed")).toBe(true);
  });

  it("sends newSpace on Enter, and the card closes", async () => {
    const { $, channel, dialog, field } = await sidebar(freshInstall());

    click($("nav .space.add"));
    type(field(), "Family");
    press(field(), "Enter");

    // Personal is blue, so the card proposes turquoise.
    expect(channel.sent).toEqual([{ type: "newSpace", name: "Family", color: "turquoise" }]);
    expect(dialog()).toBeNull();
  });

  it("sends nothing on Cancel", async () => {
    const { $, channel, dialog, field, button } = await sidebar();

    click($("nav .space.add"));
    type(field(), "Family");
    click(button("Cancel"));

    expect(channel.sent).toEqual([]);
    expect(dialog()).toBeNull();
  });
});

describe("the Space menu", () => {
  it("opens on a right-click on a Space's dot, with Edit Space…, the import, the moves, a line and Delete Space… in red", async () => {
    const { $, dot, items } = await sidebar();

    const event = rightClick(dot("Club"), 104, 480);

    expect(event.defaultPrevented).toBe(true);
    expect(items().map((i) => i.textContent)).toEqual([
      "Edit Space…",
      "Import bookmark folder…",
      "Move left",
      "Move right",
      "Delete Space…",
    ]);
    expect($("[role=menu] hr:last-of-type")?.nextElementSibling?.classList.contains("destructive")).toBe(true);
    expect($("[role=menu]")?.getAttribute("aria-label")).toBe("Club");
  });

  it("does not switch Space on a right-click", async () => {
    const { channel, dot } = await sidebar();

    rightClick(dot("Club"));

    expect(channel.sent).toEqual([]);
  });
});

describe("editing a Space", () => {
  it("opens the Edit Space card filled in with the Space's name and colour", async () => {
    const { dot, item, dialog, field, swatches, button } = await sidebar();

    rightClick(dot("Club"));
    click(item("Edit Space…"));

    expect(dialog()?.querySelector("h2")?.textContent).toBe("Edit Space");
    expect(field()?.value).toBe("Club");
    expect(swatches().find((s) => s.getAttribute("aria-checked") === "true")?.title).toBe("Orange");
    expect(button("Save")).toBeDefined();
  });

  it("sends editSpace with the new name and colour on Save", async () => {
    const { channel, dot, item, field, swatches, button, dialog } = await sidebar();

    rightClick(dot("Club"));
    click(item("Edit Space…"));
    type(field(), "Sports");
    click(swatches().find((s) => s.title === "Red"));
    click(button("Save"));

    expect(channel.sent).toEqual([{ type: "editSpace", spaceId: "club", name: "Sports", color: "red" }]);
    expect(dialog()).toBeNull();
  });
});

describe("deleting a Space", () => {
  async function confirming(pinned: number) {
    const rendered = await sidebar(spaceInUse(), pinned);
    rightClick(rendered.dot("Club"));
    click(rendered.item("Delete Space…"));
    await settle();
    return rendered;
  }

  it("asks the core how many pinned tabs the Space holds, then shows frame 4's confirmation", async () => {
    const { channel, dialog, button, lines } = await confirming(12);

    expect(channel.sent).toEqual([{ type: "spacePinnedCount", spaceId: "club" }]);
    expect(dialog()?.getAttribute("role")).toBe("alertdialog");
    expect(dialog()?.querySelector("h2")?.textContent).toBe("Delete the Space “Club”?");
    expect(lines()).toEqual([
      "Its tabs close, and you are logged out of every site you used in it.",
      "Its 12 pinned tabs are deleted with it. You cannot undo this.",
    ]);
    expect(dialog()?.querySelector("p.warning")?.textContent).toBe(
      "Its 12 pinned tabs are deleted with it. You cannot undo this.",
    );
    expect(button("Delete Space")?.classList.contains("danger")).toBe(true);
  });

  it("says “1 pinned tab” in the singular", async () => {
    const { dialog } = await confirming(1);

    expect(dialog()?.querySelector("p.warning")?.textContent).toBe(
      "Its 1 pinned tab is deleted with it. You cannot undo this.",
    );
  });

  it("leaves the red line out when nothing is pinned", async () => {
    const { lines } = await confirming(0);

    expect(lines()).toEqual(["Its tabs close, and you are logged out of every site you used in it."]);
  });

  it("sends deleteSpace with confirmed on Delete Space", async () => {
    const { channel, button, dialog } = await confirming(3);

    click(button("Delete Space"));

    expect(channel.sent.at(-1)).toEqual({ type: "deleteSpace", spaceId: "club", confirmed: true });
    expect(dialog()).toBeNull();
  });

  it("sends nothing on Cancel", async () => {
    const { channel, button, dialog } = await confirming(3);

    click(button("Cancel"));

    expect(channel.sent).toEqual([{ type: "spacePinnedCount", spaceId: "club" }]);
    expect(dialog()).toBeNull();
  });

  it("is disabled on the last Space", async () => {
    const { channel, dot, item, dialog } = await sidebar(freshInstall());

    rightClick(dot("Personal"));
    expect(item("Delete Space…")?.getAttribute("aria-disabled")).toBe("true");
    click(item("Delete Space…"));
    await settle();

    expect(channel.sent).toEqual([]);
    expect(dialog()).toBeNull();
  });
});
