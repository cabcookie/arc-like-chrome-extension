import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { setupSteps } from "../../src/entrypoints/setup/steps";
import { WORDS } from "../../src/entrypoints/setup/words";
import { tableWords, visibleWords } from "../design/sidebar-text";

// ARC-41: every word the setup page and the options page show is listed in
// docs/design/setup.md, so the owner reads them in one place.
const markdownPath = "docs/design/setup.md";
const table = () => tableWords(readFileSync(markdownPath, "utf8"));

/** Svelte's {expressions} and {#blocks} are no words; the words they show come from WORDS and the steps. */
const isExpression = (word: string) => /^\{[^]*\}$/.test(word);

const markupWords = (path: string) => {
  const source = readFileSync(path, "utf8").replace(/<script[\s\S]*?<\/script>/g, "");
  return visibleWords(source).filter((word) => !isExpression(word));
};

/** Every word the pages show: the page's own, every step's (alpha shows them all) and the markup's. */
const shownWords = () => {
  const steps = setupSteps("alpha").flatMap((step) => [
    step.title,
    step.why,
    ...step.places.flatMap((place) => [place.versions, place.path]),
    ...step.notes,
  ]);
  const markup = [
    "src/entrypoints/setup/index.html",
    "src/entrypoints/setup/App.svelte",
    "src/entrypoints/setup/Picture.svelte",
    "src/entrypoints/options/index.html",
  ].flatMap(markupWords);
  return [...new Set([...Object.values(WORDS), ...steps, ...markup])];
};

describe("docs/design/setup.md", () => {
  it("exists", () => {
    expect(existsSync(markdownPath)).toBe(true);
  });

  it("lists every word the setup page and the options page show", () => {
    const listed = table().map((row) => row.word);
    expect(shownWords().filter((word) => !listed.includes(word))).toEqual([]);
  });

  it("lists no word the pages do not show", () => {
    const shown = shownWords();
    expect(table().map((row) => row.word).filter((word) => !shown.includes(word))).toEqual([]);
  });

  it("says where each word appears", () => {
    expect(table().filter((row) => row.where === "")).toEqual([]);
  });
});
