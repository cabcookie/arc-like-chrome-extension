import { describe, expect, it } from "vitest";
import type { BookmarkNode } from "../../../src/core/adapter";
import { PAIR_SIGN, pairFolderTitle, pairOf } from "../../../src/core/split-pair/pinned-pair";

// ARC-93, choice 47: a pinned split pair is a folder whose name starts with
// "◫ " and that holds exactly two bookmarks, the left page's, then the right
// page's. Every other folder is an ordinary folder.
const bookmark = (id: string, url: string): BookmarkNode => ({ id, parentId: "f", title: id, kind: "bookmark", url });
const folder = (title: string, children: BookmarkNode[]): BookmarkNode => ({
  id: "f",
  parentId: "space",
  title,
  kind: "folder",
  children,
});
const left = bookmark("left", "https://a.example/");
const right = bookmark("right", "https://b.example/");

describe("a pinned split pair's folder", () => {
  it("names the pair with the sign U+25EB and a space before the name", () => {
    expect(PAIR_SIGN).toBe("◫ ");
    expect(pairFolderTitle("A + B")).toBe("◫ A + B");
  });

  it("is a pair while its name starts with the sign and it holds two bookmarks", () => {
    expect(pairOf(folder("◫ A + B", [left, right]))).toEqual({ id: "f", name: "A + B", left, right });
  });

  it("takes its first bookmark as the left page, so swapping them swaps the pages", () => {
    expect(pairOf(folder("◫ A + B", [right, left]))).toMatchObject({ left: right, right: left });
  });

  it("is an ordinary folder without the sign", () => {
    expect(pairOf(folder("A + B", [left, right]))).toBeUndefined();
    expect(pairOf(folder("◫A + B", [left, right]))).toBeUndefined();
    expect(pairOf(folder(" ◫ A + B", [left, right]))).toBeUndefined();
  });

  it("is an ordinary folder with one bookmark, or none", () => {
    expect(pairOf(folder("◫ A + B", [left]))).toBeUndefined();
    expect(pairOf(folder("◫ A + B", []))).toBeUndefined();
  });

  it("is an ordinary folder with a third bookmark", () => {
    expect(pairOf(folder("◫ A + B", [left, right, bookmark("third", "https://c.example/")]))).toBeUndefined();
  });

  it("is an ordinary folder with a folder or a separator in it", () => {
    const inner = folder("Inner", []);
    const separator: BookmarkNode = { id: "s", parentId: "f", title: "", kind: "separator" };
    expect(pairOf(folder("◫ A + B", [left, right, inner]))).toBeUndefined();
    expect(pairOf(folder("◫ A + B", [left, inner]))).toBeUndefined();
    expect(pairOf(folder("◫ A + B", [left, separator, right]))).toBeUndefined();
  });

  it("is never a bookmark, even one named with the sign", () => {
    expect(pairOf({ ...left, title: "◫ A + B" })).toBeUndefined();
  });
});
