// The command bar's keyboard (ARC-91, choice 33): ↑ and ↓ move the selection
// through the results and the last line without wrapping; Enter opens the
// selection; ⌘Enter (Ctrl+Enter on Windows and Linux) runs the last line
// whatever is selected; Esc closes the bar. Tab does nothing, and every other
// key edits the field, so ← and → move in the text.

/** The key pressed, with the modifiers held. */
export interface BarKeyPress {
  key: string;
  metaKey: boolean;
  ctrlKey: boolean;
}

/** Where the selection is: the selected row and how many rows there are, the last line included. */
export interface BarSelection {
  selected: number;
  rows: number;
  /** Whether the bar runs on a Mac, where ⌘ is the key Ctrl is elsewhere. */
  mac: boolean;
}

/** What a key does in the bar. */
export type BarCommand =
  | { type: "select"; index: number }
  | { type: "open" }
  | { type: "runLast" }
  | { type: "close" }
  /** The key does nothing: the field keeps the keyboard. */
  | { type: "stay" };

/** What the key does, or undefined when it edits the field. */
export function barKey(press: BarKeyPress, { selected, rows, mac }: BarSelection): BarCommand | undefined {
  switch (press.key) {
    case "ArrowDown":
      return rows === 0 ? undefined : { type: "select", index: Math.min(selected + 1, rows - 1) };
    case "ArrowUp":
      return rows === 0 ? undefined : { type: "select", index: Math.max(selected - 1, 0) };
    case "Enter":
      return (mac ? press.metaKey : press.ctrlKey) ? { type: "runLast" } : { type: "open" };
    case "Escape":
      return { type: "close" };
    case "Tab":
      return { type: "stay" };
    default:
      return undefined;
  }
}
