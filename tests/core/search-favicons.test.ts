import { describe, expect, it } from "vitest";
import { searchSpace } from "../../src/core/visits/search";

const icon = (name: string) => `data:image/png;base64,${name}`;

describe("searching a Space: each result's favicon (ARC-100)", () => {
  it("carries the favicon of each entry, tab and visited page that has one", () => {
    const results = searchSpace("docs", {
      entries: [{ id: "e1", title: "Docs entry", url: "https://docs.example/entry", open: false, favIconUrl: icon("E") }],
      tabs: [{ id: 9, title: "Docs tab", url: "https://docs.example/tab", favIconUrl: icon("T") }],
      pages: [{ url: "https://docs.example/page", title: "Docs page", time: 1, favIconUrl: icon("P") }],
    });

    expect(results).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ kind: "entry", url: "https://docs.example/entry", favIconUrl: icon("E") }),
        expect.objectContaining({ kind: "tab", url: "https://docs.example/tab", favIconUrl: icon("T") }),
        expect.objectContaining({ kind: "page", url: "https://docs.example/page", favIconUrl: icon("P") }),
      ]),
    );
  });

  it("leaves favIconUrl out of a result whose source has none", () => {
    const results = searchSpace("docs", {
      entries: [{ id: "e1", title: "Docs entry", url: "https://docs.example/entry", open: false }],
      tabs: [{ id: 9, title: "Docs tab", url: "https://docs.example/tab", favIconUrl: undefined }],
      pages: [{ url: "https://docs.example/page", title: "Docs page", time: 1 }],
    });

    expect(results).toHaveLength(3);
    for (const result of results) expect(Object.keys(result)).not.toContain("favIconUrl");
  });
});
