import { describe, expect, it } from "vitest";
import { isSplitLinkMessage } from "../../../src/core/split-pair/messages";

// ARC-85: the message the click watch in a page sends for an Option+click.
const AREA = { left: 0, top: 25, width: 1440, height: 875 };

describe("the split link message", () => {
  it("takes a web link with its screen's available area", () => {
    expect(isSplitLinkMessage({ type: "splitLink", url: "https://example.com/", area: AREA })).toBe(true);
  });

  it("refuses a link that is no web page", () => {
    expect(isSplitLinkMessage({ type: "splitLink", url: "javascript:alert(1)", area: AREA })).toBe(false);
  });

  it("refuses an area that is not four finite numbers with a size", () => {
    expect(isSplitLinkMessage({ type: "splitLink", url: "https://example.com/" })).toBe(false);
    expect(isSplitLinkMessage({ type: "splitLink", url: "https://example.com/", area: { ...AREA, left: "0" } })).toBe(false);
    expect(isSplitLinkMessage({ type: "splitLink", url: "https://example.com/", area: { ...AREA, width: NaN } })).toBe(false);
    expect(isSplitLinkMessage({ type: "splitLink", url: "https://example.com/", area: { ...AREA, height: 0 } })).toBe(false);
  });

  it("refuses every other message", () => {
    expect(isSplitLinkMessage({ type: "getState" })).toBe(false);
    expect(isSplitLinkMessage(undefined)).toBe(false);
  });
});
