import { describe, expect, it } from "vitest";
import { isSplitClick, splitLinkUrl, type ClickKeys } from "../../../src/core/split-pair/click-filter";

// ARC-85: only Option+click (Alt+click on Windows and Linux) with the main
// button on a web link opens a split pair; every other click stays the page's.
const click = (keys: Partial<ClickKeys> = {}): ClickKeys => ({
  button: 0,
  altKey: false,
  ctrlKey: false,
  metaKey: false,
  shiftKey: false,
  defaultPrevented: false,
  ...keys,
});

describe("the split pair's click filter", () => {
  it("takes an Option+click with the main button", () => {
    expect(isSplitClick(click({ altKey: true }))).toBe(true);
  });

  it("leaves a plain click to the page", () => {
    expect(isSplitClick(click())).toBe(false);
  });

  it("leaves Cmd+click and Ctrl+click to Firefox, also with Option held", () => {
    expect(isSplitClick(click({ metaKey: true }))).toBe(false);
    expect(isSplitClick(click({ ctrlKey: true }))).toBe(false);
    expect(isSplitClick(click({ altKey: true, metaKey: true }))).toBe(false);
    expect(isSplitClick(click({ altKey: true, ctrlKey: true }))).toBe(false);
  });

  it("leaves Shift+click to Firefox, also with Option held", () => {
    expect(isSplitClick(click({ shiftKey: true }))).toBe(false);
    expect(isSplitClick(click({ altKey: true, shiftKey: true }))).toBe(false);
  });

  it("leaves a middle-click to Firefox, also with Option held", () => {
    expect(isSplitClick(click({ button: 1 }))).toBe(false);
    expect(isSplitClick(click({ altKey: true, button: 1 }))).toBe(false);
  });

  it("leaves a click the page already handled", () => {
    expect(isSplitClick(click({ altKey: true, defaultPrevented: true }))).toBe(false);
  });
});

describe("the split pair's link", () => {
  it("takes http and https links", () => {
    expect(splitLinkUrl("https://example.com/a?b#c")).toBe("https://example.com/a?b#c");
    expect(splitLinkUrl("http://127.0.0.1:8080/")).toBe("http://127.0.0.1:8080/");
  });

  it("leaves every other link to the page", () => {
    expect(splitLinkUrl("javascript:void(0)")).toBeUndefined();
    expect(splitLinkUrl("mailto:someone@example.com")).toBeUndefined();
    expect(splitLinkUrl("about:blank")).toBeUndefined();
    expect(splitLinkUrl("")).toBeUndefined();
    expect(splitLinkUrl("not a url")).toBeUndefined();
  });
});
