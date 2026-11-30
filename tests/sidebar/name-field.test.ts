// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";
import NameField from "../../src/entrypoints/sidepanel/NameField.svelte";
import { mountAlone, press, type } from "./mount";

// ARC-48, frames 8 and 9: a folder is named in place, in a field with an
// accent ring. Enter keeps the name; Esc or an empty name cancels.

function field(value = "") {
  const onsubmit = vi.fn();
  const oncancel = vi.fn();
  const rendered = mountAlone(NameField, { value, onsubmit, oncancel });
  return { ...rendered, onsubmit, oncancel, input: rendered.$<HTMLInputElement>("input.inline-field") };
}

describe("the folder name field", () => {
  it("is empty and focused for a new folder, with the grey text \"Folder name\"", () => {
    const { input } = field();

    expect(input?.value).toBe("");
    expect(input?.placeholder).toBe("Folder name");
    expect(input?.getAttribute("aria-label")).toBe("Folder name");
    expect(document.activeElement).toBe(input);
  });

  it("holds the old name, selected, for a rename", () => {
    const { input } = field("Team");

    expect(input?.value).toBe("Team");
    expect(document.activeElement).toBe(input);
    expect([input?.selectionStart, input?.selectionEnd]).toEqual([0, 4]);
  });

  it("keeps the typed name on Enter, without the spaces around it", () => {
    const { input, onsubmit, oncancel } = field();

    type(input, "  Reading ");
    press(input, "Enter");

    expect(onsubmit).toHaveBeenCalledExactlyOnceWith("Reading");
    expect(oncancel).not.toHaveBeenCalled();
  });

  it("cancels on Esc", () => {
    const { input, onsubmit, oncancel } = field("Team");

    type(input, "Clients");
    press(input, "Escape");

    expect(oncancel).toHaveBeenCalledOnce();
    expect(onsubmit).not.toHaveBeenCalled();
  });

  it("cancels on Enter with an empty name", () => {
    const { input, onsubmit, oncancel } = field("Team");

    type(input, "   ");
    press(input, "Enter");

    expect(oncancel).toHaveBeenCalledOnce();
    expect(onsubmit).not.toHaveBeenCalled();
  });

  it("cancels when it loses the focus", () => {
    const { input, onsubmit, oncancel } = field();

    type(input, "Reading");
    input?.blur();

    expect(oncancel).toHaveBeenCalledOnce();
    expect(onsubmit).not.toHaveBeenCalled();
  });
});
