import { describe, expect, it } from "vitest";
import { barList, BAR_RESULTS, lastLine } from "../../src/command-bar/list";
import type { SearchResult } from "../../src/core/visits/search";

// The command bar's list (ARC-91, choices 31, 32 and 34): the results, best
// match first, at most 8, then the last line that searches the web or opens
// an address; nothing while the field is empty; and the line that says no
// result matched.

const page = (n: number): SearchResult => ({
  kind: "page",
  title: `Page ${n}`,
  url: `https://example.com/${n}`,
  opens: "openPage",
});

describe("the command bar's last line", () => {
  it("opens text that is an address, as the address field reads it", () => {
    expect(lastLine("  news.example.com ")).toEqual({ kind: "open", address: "news.example.com" });
    expect(lastLine("https://example.com/a b")).toEqual({ kind: "search", text: "https://example.com/a b" });
  });

  it("searches the web for any other text, trimmed", () => {
    expect(lastLine("  club schedule ")).toEqual({ kind: "search", text: "club schedule" });
  });

  it("is not there while the field is blank", () => {
    expect(lastLine("   ")).toBeUndefined();
  });
});

describe("the command bar's list", () => {
  it("lists nothing while the field is empty, not even the last line (choice 32)", () => {
    expect(barList("", [])).toEqual({ results: [], last: undefined, nothing: false, selected: -1 });
  });

  it("shows the results in the order the core ranked them, then the last line, with the first result selected", () => {
    const results = [page(1), page(2), page(3)];

    expect(barList("page", results)).toEqual({
      results,
      last: { kind: "search", text: "page" },
      nothing: false,
      selected: 0,
    });
  });

  it("shows at most 8 results", () => {
    const results = Array.from({ length: 12 }, (_, n) => page(n));

    const list = barList("page", results);

    expect(BAR_RESULTS).toBe(8);
    expect(list.results).toEqual(results.slice(0, 8));
    expect(list.last).toEqual({ kind: "search", text: "page" });
  });

  it("says that nothing matches and selects the last line when there is no result (choice 34)", () => {
    expect(barList("zebra", [])).toEqual({
      results: [],
      last: { kind: "search", text: "zebra" },
      nothing: true,
      selected: 0,
    });
  });
});
