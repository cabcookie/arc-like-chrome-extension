import { describe, expect, it } from "vitest";
import { keyboardMove, visibleRows } from "../../src/entrypoints/sidepanel/keyboard-move";
import { spaceInUse } from "./states";

// ARC-61, choice 19 of the mock-up (ARC-55): the move a key sends for the
// focused pinned row, the same move a drop sends (ARC-45), and the words a
// screen reader hears after it.
const tree = () => spaceInUse().pinned;
const collapsed = new Set(["team"]);

/** Frame 1 with an entry "Notes" after the collapsed folder "Team". */
function withNotesAfterTeam() {
  const pinned = tree();
  const notes = { kind: "entry" as const, id: "notes", title: "Notes", url: "https://notes.example/", open: false, drifted: false };
  return { ...pinned, children: [...pinned.children, notes] };
}

describe("⌥↑ and ⌥↓", () => {
  it("move a row one place up or down within its folder", () => {
    expect(keyboardMove(tree(), collapsed, "mail", "down")).toEqual({
      move: { id: "mail", parentId: "folder-work", index: 1 },
      words: "Moved down",
    });
    expect(keyboardMove(tree(), collapsed, "calendar", "up")).toEqual({
      move: { id: "calendar", parentId: "folder-work", index: 0 },
      words: "Moved up",
    });
    expect(keyboardMove(tree(), collapsed, "issues", "up")).toEqual({
      move: { id: "issues", parentId: "addon", index: 0 },
      words: "Moved up",
    });
  });

  it("move a row past a folder, not into it, and a folder with everything in it", () => {
    expect(keyboardMove(tree(), collapsed, "calendar", "down")?.move).toEqual({ id: "calendar", parentId: "folder-work", index: 2 });
    expect(keyboardMove(tree(), collapsed, "addon", "down")?.move).toEqual({ id: "addon", parentId: "folder-work", index: 3 });
  });

  it("do nothing at the top or the bottom of the folder", () => {
    expect(keyboardMove(tree(), collapsed, "mail", "up")).toBeUndefined();
    expect(keyboardMove(tree(), collapsed, "team", "down")).toBeUndefined();
    expect(keyboardMove(tree(), collapsed, "api", "down")).toBeUndefined();
  });
});

describe("⌥→", () => {
  it("moves a row into the folder right before it, at that folder's end", () => {
    expect(keyboardMove(tree(), collapsed, "team", "into")).toEqual({
      move: { id: "team", parentId: "addon", index: 3 },
      words: "Moved into “Add-on project”",
    });
  });

  it("opens that folder when it is collapsed", () => {
    expect(keyboardMove(withNotesAfterTeam(), collapsed, "notes", "into")).toEqual({
      move: { id: "notes", parentId: "team", index: 1 },
      words: "Moved into “Team”",
      open: "team",
    });
  });

  it("does nothing when the row before is an entry, or there is none", () => {
    expect(keyboardMove(tree(), collapsed, "calendar", "into")).toBeUndefined();
    expect(keyboardMove(tree(), collapsed, "mail", "into")).toBeUndefined();
    expect(keyboardMove(tree(), collapsed, "bugzilla", "into")).toBeUndefined();
  });
});

describe("⌥←", () => {
  it("moves a row out of its folder, to just after that folder", () => {
    expect(keyboardMove(tree(), collapsed, "api", "out")).toEqual({
      move: { id: "api", parentId: "addon", index: 3 },
      words: "Moved out of “Reading”",
    });
    expect(keyboardMove(tree(), collapsed, "mdn", "out")).toEqual({
      move: { id: "mdn", parentId: "folder-work", index: 3 },
      words: "Moved out of “Add-on project”",
    });
  });

  it("does nothing at the Space's top level, or for a row not in the tree", () => {
    expect(keyboardMove(tree(), collapsed, "mail", "out")).toBeUndefined();
    expect(keyboardMove(tree(), collapsed, "gone", "out")).toBeUndefined();
  });
});

describe("the rows ↑ and ↓ move the focus between", () => {
  it("are the rows on screen, top to bottom, without the rows of a collapsed folder", () => {
    expect(visibleRows(tree(), collapsed)).toEqual(["mail", "calendar", "addon", "mdn", "issues", "reading", "bugzilla", "api", "team"]);
    expect(visibleRows(tree(), new Set(["addon"]))).toEqual(["mail", "calendar", "addon", "team", "wiki"]);
  });
});
