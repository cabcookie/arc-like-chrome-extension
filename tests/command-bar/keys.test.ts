import { describe, expect, it } from "vitest";
import { barKey } from "../../src/command-bar/keys";

// The command bar's keyboard (ARC-91, choice 33): ↑ and ↓ move the selection
// through the results and the last line without wrapping, Enter opens the
// selection, ⌘Enter (Ctrl+Enter on Windows and Linux) runs the last line, Esc
// closes the bar, Tab does nothing, and every other key edits the field.

const key = (k: string, modifiers: { metaKey?: boolean; ctrlKey?: boolean; shiftKey?: boolean; altKey?: boolean } = {}) => ({
  key: k,
  metaKey: false,
  ctrlKey: false,
  shiftKey: false,
  altKey: false,
  ...modifiers,
});

/** Three rows: two results and the last line; the first is selected. */
const three = { selected: 0, rows: 3, mac: false };

describe("the command bar's keyboard", () => {
  it("moves the selection down and up", () => {
    expect(barKey(key("ArrowDown"), three)).toEqual({ type: "select", index: 1 });
    expect(barKey(key("ArrowUp"), { ...three, selected: 2 })).toEqual({ type: "select", index: 1 });
  });

  it("does not wrap at either end", () => {
    expect(barKey(key("ArrowDown"), { ...three, selected: 2 })).toEqual({ type: "select", index: 2 });
    expect(barKey(key("ArrowUp"), three)).toEqual({ type: "select", index: 0 });
  });

  it("leaves the arrow keys to the field while the list is empty", () => {
    expect(barKey(key("ArrowDown"), { selected: -1, rows: 0, mac: false })).toBeUndefined();
  });

  it("opens the selection with Enter", () => {
    expect(barKey(key("Enter"), three)).toEqual({ type: "open" });
  });

  it("runs the last line with Ctrl+Enter on Windows and Linux, and ⌘Enter on a Mac", () => {
    expect(barKey(key("Enter", { ctrlKey: true }), three)).toEqual({ type: "runLast" });
    expect(barKey(key("Enter", { metaKey: true }), { ...three, mac: true })).toEqual({ type: "runLast" });
    expect(barKey(key("Enter", { ctrlKey: true }), { ...three, mac: true })).toEqual({ type: "open" });
  });

  it("closes the bar with Esc", () => {
    expect(barKey(key("Escape"), three)).toEqual({ type: "close" });
  });

  it("keeps Tab from leaving the field", () => {
    expect(barKey(key("Tab"), three)).toEqual({ type: "stay" });
  });

  it("leaves every other key to the field", () => {
    for (const other of ["a", "ArrowLeft", "ArrowRight", "Backspace", "Home"]) {
      expect(barKey(key(other), three), other).toBeUndefined();
    }
  });
});
