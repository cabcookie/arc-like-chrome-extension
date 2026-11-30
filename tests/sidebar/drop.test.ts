import { describe, expect, it } from "vitest";
import type { PinnedEntry, PinnedFolder, PinnedNode } from "../../src/core/pinned/tree";
import { dropMove, dropPlace } from "../../src/entrypoints/sidepanel/drop";

// ARC-45: where a dragged pinned entry or folder lands, as the move the
// sidebar sends to the core. The index is the node's place in its new folder
// once it has moved, as Firefox's bookmarks.move takes it.
const entry = (id: string): PinnedEntry => ({ kind: "entry", id, title: id, url: `https://${id}.example/`, open: false, drifted: false });
const folder = (id: string, children: PinnedNode[] = []): PinnedFolder => ({ kind: "folder", id, title: id, children });

/**
 * root
 *   a, b,
 *   projects: [docs, archive: [old]], c
 */
const tree = () =>
  folder("root", [entry("a"), entry("b"), folder("projects", [entry("docs"), folder("archive", [entry("old")])]), entry("c")]);

describe("dropPlace", () => {
  it("puts an entry before the row in the row's upper half, and after it in the lower half", () => {
    expect(dropPlace({ kind: "entry", expanded: false }, 0, 30)).toBe("before");
    expect(dropPlace({ kind: "entry", expanded: false }, 14, 30)).toBe("before");
    expect(dropPlace({ kind: "entry", expanded: false }, 16, 30)).toBe("after");
    expect(dropPlace({ kind: "entry", expanded: false }, 30, 30)).toBe("after");
  });

  it("puts it into a folder in the middle of the folder's row, and before it at the top", () => {
    expect(dropPlace({ kind: "folder", expanded: true }, 3, 30)).toBe("before");
    expect(dropPlace({ kind: "folder", expanded: true }, 15, 30)).toBe("into");
    expect(dropPlace({ kind: "folder", expanded: false }, 15, 30)).toBe("into");
  });

  it("puts it after a collapsed folder at the bottom of its row, and into an expanded one", () => {
    expect(dropPlace({ kind: "folder", expanded: false }, 27, 30)).toBe("after");
    expect(dropPlace({ kind: "folder", expanded: true }, 27, 30)).toBe("into");
  });
});

describe("dropMove", () => {
  it("moves an entry before a row, in the same folder", () => {
    expect(dropMove(tree(), "c", "a", "before")).toEqual({ id: "c", parentId: "root", index: 0 });
    expect(dropMove(tree(), "c", "b", "before")).toEqual({ id: "c", parentId: "root", index: 1 });
  });

  it("moves an entry after a row, counting the place it leaves", () => {
    expect(dropMove(tree(), "a", "b", "after")).toEqual({ id: "a", parentId: "root", index: 1 });
    expect(dropMove(tree(), "a", "c", "after")).toEqual({ id: "a", parentId: "root", index: 3 });
    expect(dropMove(tree(), "a", "projects", "before")).toEqual({ id: "a", parentId: "root", index: 1 });
  });

  it("moves an entry before or after a row in another folder", () => {
    expect(dropMove(tree(), "a", "docs", "before")).toEqual({ id: "a", parentId: "projects", index: 0 });
    expect(dropMove(tree(), "a", "docs", "after")).toEqual({ id: "a", parentId: "projects", index: 1 });
    expect(dropMove(tree(), "old", "c", "after")).toEqual({ id: "old", parentId: "root", index: 4 });
  });

  it("moves an entry into a folder, at its end", () => {
    expect(dropMove(tree(), "a", "projects", "into")).toEqual({ id: "a", parentId: "projects", index: 2 });
    expect(dropMove(tree(), "c", "archive", "into")).toEqual({ id: "c", parentId: "archive", index: 1 });
    expect(dropMove(tree(), "docs", "archive", "into")).toEqual({ id: "docs", parentId: "archive", index: 1 });
  });

  it("moves an entry already in the folder to the folder's end", () => {
    const withTwo = folder("root", [folder("f", [entry("x"), entry("y")])]);

    expect(dropMove(withTwo, "x", "f", "into")).toEqual({ id: "x", parentId: "f", index: 1 });
  });

  it("moves a folder with everything in it", () => {
    expect(dropMove(tree(), "archive", "a", "before")).toEqual({ id: "archive", parentId: "root", index: 0 });
    expect(dropMove(tree(), "projects", "a", "after")).toEqual({ id: "projects", parentId: "root", index: 1 });
  });

  it("refuses to drop a folder into itself or into one of its subfolders", () => {
    expect(dropMove(tree(), "projects", "projects", "into")).toBeUndefined();
    expect(dropMove(tree(), "projects", "archive", "into")).toBeUndefined();
    expect(dropMove(tree(), "projects", "docs", "before")).toBeUndefined();
    expect(dropMove(tree(), "projects", "old", "after")).toBeUndefined();
  });

  it("does nothing where the node already is", () => {
    expect(dropMove(tree(), "b", "b", "before")).toBeUndefined();
    expect(dropMove(tree(), "b", "a", "after")).toBeUndefined();
    expect(dropMove(tree(), "b", "projects", "before")).toBeUndefined();
    expect(dropMove(tree(), "c", "root", "into")).toBeUndefined();
    expect(dropMove(tree(), "old", "archive", "into")).toBeUndefined();
  });

  it("does nothing for a node that is not in the tree, or onto one that is not", () => {
    expect(dropMove(tree(), "elsewhere", "a", "before")).toBeUndefined();
    expect(dropMove(tree(), "a", "elsewhere", "before")).toBeUndefined();
    expect(dropMove(tree(), "a", "b", "into")).toBeUndefined();
  });

  it("never moves the Space's folder itself", () => {
    expect(dropMove(tree(), "root", "a", "before")).toBeUndefined();
    expect(dropMove(tree(), "a", "root", "before")).toBeUndefined();
  });
});
