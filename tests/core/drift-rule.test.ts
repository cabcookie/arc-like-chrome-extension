import { describe, expect, it } from "vitest";
import { drifted } from "../../src/core/pinned/drift";

// The rule that tells a drift from a redirect when a bound tab loads: only a
// different origin, path or query drifts (ARC-28's decision).
describe("a bound tab's URL", () => {
  const entry = "https://app.example/inbox";

  it.each([
    ["the entry's URL", "https://app.example/inbox"],
    ["another fragment", "https://app.example/inbox#unread"],
    ["a trailing slash added", "https://app.example/inbox/"],
    ["another letter case in the host", "https://App.Example/inbox"],
    ["the default port written out", "https://app.example:443/inbox"],
  ])("has not drifted when it is %s", (_, url) => {
    expect(drifted(entry, url)).toBe(false);
  });

  it("has not drifted when an http entry loads over https", () => {
    expect(drifted("http://docs.example/guide", "https://docs.example/guide")).toBe(false);
  });

  it.each([
    ["another path", "https://app.example/sent"],
    ["a query, as a login redirect back to the page may add", "https://app.example/inbox?session=1"],
    ["another host", "https://login.app.example/inbox"],
    ["another port", "https://app.example:8443/inbox"],
    ["another scheme than http or https", "ftp://app.example/inbox"],
  ])("has drifted when it has %s", (_, url) => {
    expect(drifted(entry, url)).toBe(true);
  });

  it("has drifted when a pinned video's tab plays another video", () => {
    expect(drifted("https://video.example/watch?v=A", "https://video.example/watch?v=B")).toBe(true);
    expect(drifted("https://video.example/watch?v=A", "https://video.example/watch?v=A#t=30")).toBe(false);
    expect(drifted("http://video.example/watch?v=A", "https://video.example/watch/?v=A")).toBe(false);
  });

  it("compares URLs that are not web pages by their scheme and path", () => {
    expect(drifted("about:blank", "about:blank#top")).toBe(false);
    expect(drifted("about:blank", "data:text/html,<title>Other</title>")).toBe(true);
  });

  it("compares URLs it cannot read as they are", () => {
    expect(drifted("not a url", "not a url")).toBe(false);
    expect(drifted("not a url", "https://app.example/inbox")).toBe(true);
  });
});
