import { describe, expect, it } from "vitest";
import type { PinnedFolder } from "../../src/core/pinned/tree";
import { reuseUnchanged } from "../../src/entrypoints/sidepanel/reuse";

// ARC-33, principle 5: the core sends the whole state after every change, as
// new objects. The panel keeps the objects of every part that did not change,
// so it redraws only what did.
const tree = (mailOpen: boolean): PinnedFolder => ({
  kind: "folder",
  id: "root",
  title: "Work",
  children: [
    { kind: "entry", id: "mail", title: "Mail", url: "https://mail.example/", open: mailOpen, drifted: false },
    {
      kind: "folder",
      id: "docs",
      title: "Docs",
      children: [{ kind: "entry", id: "mdn", title: "MDN", url: "https://mdn.example/", open: false, drifted: false }],
    },
  ],
});

describe("reusing the unchanged parts of a new state", () => {
  it("keeps the old object of every node that did not change", () => {
    const before = tree(false);

    const after = reuseUnchanged(before, tree(true));

    expect(after).toEqual(tree(true));
    expect(after).not.toBe(before);
    expect(after.children[0]).not.toBe(before.children[0]);
    expect(after.children[1]).toBe(before.children[1]);
  });

  it("keeps the old tree when nothing changed", () => {
    const before = tree(false);

    expect(reuseUnchanged(before, tree(false))).toBe(before);
  });

  it("takes the new value when the old one is missing or of another shape", () => {
    const next = tree(false);

    expect(reuseUnchanged(undefined, next)).toBe(next);
    expect(reuseUnchanged([1, 2], [1, 2, 3])).toEqual([1, 2, 3]);
    expect(reuseUnchanged({ a: 1 }, { a: 1, b: 2 })).toEqual({ a: 1, b: 2 });
  });
});
