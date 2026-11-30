import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { visibleWords } from "./sidebar-text";

// ARC-26: the parts of the sidebar that ARC-22's proposal left out, added to
// the same mock-up.
const read = () => readFileSync("docs/design/sidebar.html", "utf8");
const markdown = () => readFileSync("docs/design/sidebar.md", "utf8");

/** The numbered item `n` under "## Choices this proposal makes" in sidebar.md. */
const choice = (n: number): string =>
  (markdown().split(/^## Choices this proposal makes$/m)[1] ?? "")
    .split(/^(?=\d+\. )/m)
    .find((item) => item.startsWith(`${n}. `)) ?? "";

/** The HTML of the element that carries `data-state="<state>"`, up to its closing tag. */
const frame = (html: string, state: string): string => {
  const start = html.search(new RegExp(`<([a-z]+)[^>]*data-state="${state}"`));
  if (start < 0) return "";
  const name = html.slice(start + 1).match(/^[a-z]+/)?.[0] ?? "";
  const tags = new RegExp(`<${name}\\b|</${name}>`, "g");
  tags.lastIndex = start;
  let depth = 0;
  for (let match = tags.exec(html); match; match = tags.exec(html)) {
    depth += match[0].startsWith("</") ? -1 : 1;
    if (depth === 0) return html.slice(start, match.index + match[0].length);
  }
  return html.slice(start);
};

/**
 * Firefox's container colours, as `contextualIdentities` names them, with the
 * value Firefox draws them in. "toolbar" is left out: it follows the theme.
 */
const CONTAINER_COLOURS: Record<string, string> = {
  blue: "#37adff",
  turquoise: "#00c79a",
  green: "#51cd00",
  yellow: "#ffcb00",
  orange: "#ff9f00",
  red: "#ff613d",
  pink: "#ff4bda",
  purple: "#af51f5",
};

/** The colours a frame offers: each swatch's `data-colour` and its `--c`. */
const swatches = (html: string): [string, string][] =>
  [...html.matchAll(/<[^>]*\bdata-colour="([^"]+)"[^>]*>/g)].map((match) => [
    match[1] ?? "",
    match[0].match(/--c:\s*(#[0-9a-f]{6})/i)?.[1]?.toLowerCase() ?? "",
  ]);

describe("docs/design/sidebar.html, part 2", () => {
  it("shows the confirmation after the copy button: Link copied", () => {
    const html = frame(read(), "link-copied");
    expect(html).not.toBe("");
    expect(visibleWords(html)).toContain("Link copied");
  });

  it.each([
    ["folder-menu", ["New folder", "Rename folder", "Delete folder"]],
    ["folder-new", ["Folder name"]],
    ["folder-rename", []],
  ])("shows the folder action %s with its words", (state, words) => {
    const html = frame(read(), state);
    expect(html).not.toBe("");
    expect(visibleWords(html)).toEqual(expect.arrayContaining(words));
  });

  it("deletes an empty folder from the folder menu, without a confirmation", () => {
    const html = frame(read(), "folder-delete-empty");
    expect(visibleWords(html)).toEqual(["Delete folder"]);
  });

  it.each([
    ["space-new", ["New Space", "Name", "Colour", "Cancel", "Create Space"]],
    ["space-menu", ["Edit Space…", "Delete Space…"]],
    ["space-edit", ["Edit Space", "Name", "Colour", "Cancel", "Save"]],
  ])("shows the Space action %s with its words", (state, words) => {
    const html = frame(read(), state);
    expect(html).not.toBe("");
    expect(visibleWords(html)).toEqual(expect.arrayContaining(words));
  });

  it.each(["space-new", "space-edit"])("offers Firefox's container colours, and only those, in %s", (state) => {
    expect(Object.fromEntries(swatches(frame(read(), state)))).toEqual(CONTAINER_COLOURS);
  });

  it("draws every Space dot in a container colour", () => {
    const dots = [...read().matchAll(/<button class="space(?! add)[^"]*"[^>]*--c:\s*(#[0-9a-f]{6})/gi)];
    expect(dots.length).toBeGreaterThan(0);
    const palette = Object.values(CONTAINER_COLOURS);
    expect(dots.map((dot) => dot[1]?.toLowerCase()).filter((hex) => !palette.includes(hex ?? ""))).toEqual([]);
  });

  // ARC-25, option B: deleting a Space deletes its bookmark folder too.
  it("says in the Delete Space confirmation that the pinned tabs are deleted with the Space", () => {
    const words = visibleWords(frame(read(), "confirm-delete-space"));
    expect(words).toContain("Its {count} pinned tabs are deleted with it. You cannot undo this.");
    expect(words.join(" ")).not.toMatch(/\bstay\b/);
  });

  it("marks the choice on deleting a Space as decided, with option B", () => {
    expect(choice(2)).toMatch(/Decided/);
    expect(choice(2)).toMatch(/ARC-25/);
    expect(choice(2)).toMatch(/deletes its bookmark folder/);
  });

  // ARC-24: the first Space after install is "Personal", in blue.
  it("names the first Space after install Personal, in blue", () => {
    const html = frame(read(), "empty");
    expect(visibleWords(html)).toContain("Personal");
    expect(html).toMatch(/class="space active"[^>]*--c:#37adff/);
    expect(choice(3)).toMatch(/Decided/);
  });

  // ARC-14: copying the URL defaults to Option+Shift+C, since Cmd+Shift+C is
  // Firefox's own key.
  it("names Option+Shift+C as the key that copies the link, never Cmd+Shift+C", () => {
    for (const text of [read(), markdown()]) {
      expect(text).not.toMatch(/⌘⇧C|Ctrl\+Shift\+C/);
    }
    expect(read()).toContain("<kbd>⌥⇧C</kbd>");
    expect(markdown()).toMatch(/⌥⇧C \(Alt\+Shift\+C on Windows and Linux\)/);
  });
});
