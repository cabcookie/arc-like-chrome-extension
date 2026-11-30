// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";
import SpaceCard from "../../src/entrypoints/sidepanel/SpaceCard.svelte";
import { click } from "./fake-channel";
import { mountAlone, press, type } from "./mount";

// ARC-49, frames 10 and 12 of the mock-up approved in ARC-35: the card that
// creates or edits a Space, with a name, eight colour dots, Cancel and the
// accent button.

function card(props: { heading?: string; confirm?: string; name?: string; color?: string } = {}) {
  const onsave = vi.fn();
  const oncancel = vi.fn();
  const rendered = mountAlone(SpaceCard, {
    heading: props.heading ?? "New Space",
    confirm: props.confirm ?? "Create Space",
    name: props.name ?? "",
    color: (props.color ?? "turquoise") as "turquoise",
    onsave,
    oncancel,
  });
  const field = () => rendered.$<HTMLInputElement>("input");
  const swatches = () => rendered.$$<HTMLButtonElement>("[role=radiogroup] [role=radio]");
  const buttons = () => rendered.$$<HTMLButtonElement>(".buttons button");
  return { ...rendered, onsave, oncancel, field, swatches, buttons };
}

describe("the Space card", () => {
  it("shows its heading, a Name field, the Colour dots, Cancel and the accent button, over a scrim", () => {
    const { $, field, buttons } = card();

    const dialog = $(".scrim > .dialog[role=dialog]");
    expect(dialog?.querySelector("h2")?.textContent).toBe("New Space");
    expect(dialog?.getAttribute("aria-labelledby")).toBe(dialog?.querySelector("h2")?.id);
    expect($$text($, ".field-label")).toEqual(["Name", "Colour"]);
    expect(field()?.labels?.[0]?.textContent).toBe("Name");
    expect($("[role=radiogroup]")?.getAttribute("aria-label")).toBe("Colour");
    expect(buttons().map((b) => b.textContent)).toEqual(["Cancel", "Create Space"]);
    expect(buttons()[1]?.classList.contains("primary")).toBe(true);
  });

  it("offers eight colours with Firefox's names as tooltips, and no \"toolbar\"", () => {
    const { swatches } = card();

    expect(swatches().map((s) => s.title)).toEqual(["Blue", "Turquoise", "Green", "Yellow", "Orange", "Red", "Pink", "Purple"]);
    expect(swatches().map((s) => s.style.getPropertyValue("--c"))).toEqual([
      "#37adff",
      "#00c79a",
      "#51cd00",
      "#ffcb00",
      "#ff9f00",
      "#ff613d",
      "#ff4bda",
      "#af51f5",
    ]);
  });

  it("rings the colour it is given, and the dot the user picks instead", () => {
    const { swatches } = card({ color: "turquoise" });

    expect(swatches().map((s) => s.getAttribute("aria-checked"))).toEqual(["false", "true", "false", "false", "false", "false", "false", "false"]);

    click(swatches()[4]);

    expect(swatches().map((s) => s.getAttribute("aria-checked"))).toEqual(["false", "false", "false", "false", "true", "false", "false", "false"]);
  });

  it("puts the focus in the Name field, filled in when editing", () => {
    const { field } = card({ heading: "Edit Space", confirm: "Save", name: "Club", color: "orange" });

    expect(field()?.value).toBe("Club");
    expect(document.activeElement).toBe(field());
  });

  it("saves the trimmed name and the picked colour with the accent button", () => {
    const { field, swatches, buttons, onsave } = card();

    type(field(), "  Family ");
    click(swatches()[6]);
    click(buttons()[1]);

    expect(onsave).toHaveBeenCalledExactlyOnceWith("Family", "pink");
  });

  it("saves with Enter, as the accent button does", () => {
    const { field, onsave } = card();

    type(field(), "Family");
    const event = press(field(), "Enter");

    expect(event.defaultPrevented).toBe(true);
    expect(onsave).toHaveBeenCalledExactlyOnceWith("Family", "turquoise");
  });

  it("refuses an empty name: nothing is saved and the card stays", () => {
    const { $, field, buttons, onsave, oncancel } = card();

    type(field(), "   ");
    press(field(), "Enter");
    click(buttons()[1]);

    expect(onsave).not.toHaveBeenCalled();
    expect(oncancel).not.toHaveBeenCalled();
    expect($(".dialog")).not.toBeNull();
  });

  it("cancels with Cancel or Esc, and saves nothing", () => {
    const first = card();
    type(first.field(), "Family");
    click(first.buttons()[0]);
    expect(first.oncancel).toHaveBeenCalledOnce();
    expect(first.onsave).not.toHaveBeenCalled();

    const second = card();
    press(second.field(), "Escape");
    expect(second.oncancel).toHaveBeenCalledOnce();
    expect(second.onsave).not.toHaveBeenCalled();
  });
});

function $$text($: (selector: string) => HTMLElement | null, selector: string): string[] {
  return [...($(".dialog")?.querySelectorAll(selector) ?? [])].map((e) => e.textContent ?? "");
}
