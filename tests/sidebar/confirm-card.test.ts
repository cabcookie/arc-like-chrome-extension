// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";
import ConfirmCard from "../../src/entrypoints/sidepanel/ConfirmCard.svelte";
import { click } from "./fake-channel";
import { mountAlone, press } from "./mount";

// ARC-48, frame 3: a confirmation is a card over the sidebar, not a browser
// dialog: a heading, its lines, an optional red line, Cancel and a red button.
// Sidebar part 2b reuses it to delete a Space.

function card(props: { lines?: string[]; warning?: string } = {}) {
  const onconfirm = vi.fn();
  const oncancel = vi.fn();
  const rendered = mountAlone(ConfirmCard, {
    heading: "Delete “Reading”?",
    lines: props.lines ?? ["The folder holds 4 pinned tabs. They are deleted with it."],
    ...(props.warning !== undefined && { warning: props.warning }),
    confirm: "Delete folder",
    onconfirm,
    oncancel,
  });
  const buttons = () => rendered.$$<HTMLButtonElement>(".buttons button");
  return { ...rendered, onconfirm, oncancel, buttons };
}

describe("the confirmation card", () => {
  it("shows its heading, its lines, Cancel and the red button, over a scrim", () => {
    const { $, $$, buttons } = card({ lines: ["One.", "Two."] });

    const dialog = $(".scrim > .dialog");
    expect(dialog?.getAttribute("role")).toBe("alertdialog");
    expect(dialog?.querySelector("h2")?.textContent).toBe("Delete “Reading”?");
    expect(document.getElementById(dialog!.getAttribute("aria-labelledby")!)).toBe(dialog?.querySelector("h2"));
    expect($$(".dialog p").map((p) => p.textContent)).toEqual(["One.", "Two."]);
    expect($(".dialog .warning")).toBeNull();
    expect(buttons().map((b) => b.textContent)).toEqual(["Cancel", "Delete folder"]);
    expect(buttons().map((b) => b.classList.contains("danger"))).toEqual([false, true]);
  });

  it("shows the red line last, when it has one", () => {
    const { $$ } = card({ lines: ["One."], warning: "Lost for good." });

    expect($$(".dialog p").map((p) => [p.textContent, p.classList.contains("warning")])).toEqual([
      ["One.", false],
      ["Lost for good.", true],
    ]);
  });

  it("confirms with the red button, and cancels with Cancel or Esc", () => {
    const { buttons, onconfirm, oncancel, $ } = card();

    click(buttons()[1]);
    expect(onconfirm).toHaveBeenCalledOnce();

    click(buttons()[0]);
    press($(".dialog"), "Escape");
    expect(oncancel).toHaveBeenCalledTimes(2);
    expect(onconfirm).toHaveBeenCalledOnce();
  });

  it("puts the focus on Cancel, so Enter alone deletes nothing", () => {
    const { buttons } = card();

    expect(document.activeElement).toBe(buttons()[0]);
  });
});
