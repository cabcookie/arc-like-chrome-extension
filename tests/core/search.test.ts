import { describe, expect, it } from "vitest";
import { searchSpace, type SearchSources } from "../../src/core/visits/search";

const none: SearchSources = { entries: [], tabs: [], pages: [] };
const urls = (query: string, sources: SearchSources) => searchSpace(query, sources).map((r) => r.url);

describe("searching a Space", () => {
  it("returns each kind with its title, URL and what opening it does", () => {
    const results = searchSpace("docs", {
      entries: [
        { id: "e1", title: "Docs closed", url: "https://docs.example/closed", open: false },
        { id: "e2", title: "Docs open", url: "https://docs.example/open", open: true, tabId: 4 },
      ],
      tabs: [{ id: 9, title: "Docs tab", url: "https://docs.example/tab" }],
      pages: [{ url: "https://docs.example/page", title: "Docs page", time: 1 }],
    });

    expect(results).toEqual(
      expect.arrayContaining([
        { kind: "entry", entryId: "e1", title: "Docs closed", url: "https://docs.example/closed", opens: "openEntry" },
        { kind: "entry", entryId: "e2", title: "Docs open", url: "https://docs.example/open", opens: "focusTab" },
        { kind: "tab", tabId: 9, title: "Docs tab", url: "https://docs.example/tab", opens: "focusTab" },
        { kind: "page", title: "Docs page", url: "https://docs.example/page", opens: "openPage" },
      ]),
    );
    expect(results).toHaveLength(4);
  });

  it("matches the title and the URL, ignoring case, and needs every word of the query", () => {
    const sources: SearchSources = {
      ...none,
      pages: [
        { url: "https://example.com/a", title: "Quarterly Report", time: 1 },
        { url: "https://reports.example/b", title: "Budget", time: 2 },
        { url: "https://example.com/c", title: "Holiday photos", time: 3 },
      ],
    };

    expect(urls("REPORT", sources).sort()).toEqual(["https://example.com/a", "https://reports.example/b"]);
    expect(urls("quarterly report", sources)).toEqual(["https://example.com/a"]);
    expect(urls("budget photos", sources)).toEqual([]);
  });

  it("ignores accents in the query, the title and the URL", () => {
    const sources: SearchSources = {
      ...none,
      pages: [
        { url: "https://example.com/cafe", title: "Café Müller", time: 1 },
        { url: "https://example.com/r%C3%A9sum%C3%A9", title: "Resume", time: 2 },
      ],
    };

    expect(urls("cafe muller", sources)).toEqual(["https://example.com/cafe"]);
    expect(urls("CAFÉ", sources)).toEqual(["https://example.com/cafe"]);
    expect(urls("resumé", sources)).toEqual(["https://example.com/r%C3%A9sum%C3%A9"]);
  });

  it("orders equal ranks by kind, open tab, then pinned entry, then visited page, before recency", () => {
    const results = searchSpace("notes", {
      entries: [{ id: "e1", title: "Notes pinned", url: "https://example.com/pinned", open: false }],
      tabs: [{ id: 3, title: "Notes tab", url: "https://example.com/tab" }],
      pages: [
        { url: "https://example.com/page", title: "Notes visited", time: 50 },
        { url: "https://example.com/pinned", title: "Notes pinned", time: 20 },
        { url: "https://example.com/tab", title: "Notes tab", time: 10 },
      ],
    });

    expect(results.map((r) => r.kind)).toEqual(["tab", "entry", "page"]);
  });

  it("finds nothing for a blank query", () => {
    expect(searchSpace("   ", { ...none, pages: [{ url: "https://a.example/", title: "A", time: 1 }] })).toEqual([]);
  });

  it("ranks prefix matches first, then word starts, then any match, and recent first within each", () => {
    const sources: SearchSources = {
      ...none,
      pages: [
        { url: "https://example.com/1", title: "Pre-git notes", time: 9 },
        { url: "https://example.com/2", title: "Learn git today", time: 5 },
        { url: "https://github.com/", title: "Hub", time: 1 },
        { url: "https://example.com/3", title: "Digital", time: 8 },
        { url: "https://www.gitlab.example/", title: "Lab", time: 2 },
      ],
    };

    expect(urls("git", sources)).toEqual([
      // The title or the address without scheme and "www." starts with the query.
      "https://www.gitlab.example/",
      "https://github.com/",
      // A word starts with it.
      "https://example.com/1",
      "https://example.com/2",
      // It appears anywhere.
      "https://example.com/3",
    ]);
  });

  it("shows a page once: an open tab or a pinned entry wins over a visited row for the same URL", () => {
    const url = "https://example.com/";
    const results = searchSpace("example", {
      entries: [{ id: "e1", title: "Pinned", url: "https://example.com/pinned", open: false }],
      tabs: [{ id: 3, title: "Tab", url }],
      pages: [
        { url, title: "Visited", time: 1 },
        { url: "https://example.com/pinned", title: "Visited pinned", time: 2 },
      ],
    });

    expect(results.map((r) => r.kind).sort()).toEqual(["entry", "tab"]);
  });

  it("prefers an open pinned entry, then an open tab, then a closed pinned entry, for the same URL", () => {
    const url = "https://example.com/";
    const tabs = [{ id: 3, title: "Tab", url }];
    const closed = { id: "e1", title: "Closed", url, open: false };
    const open = { id: "e2", title: "Open", url, open: true, tabId: 5 };

    expect(searchSpace("example", { ...none, entries: [closed, open], tabs })).toEqual([
      { kind: "entry", entryId: "e2", title: "Open", url, opens: "focusTab" },
    ]);
    expect(searchSpace("example", { ...none, entries: [closed], tabs })).toEqual([
      { kind: "tab", tabId: 3, title: "Tab", url, opens: "focusTab" },
    ]);
  });

  it("returns at most the limit, 10 by default", () => {
    const pages = Array.from({ length: 30 }, (_, n) => ({ url: `https://example.com/${n}`, title: `Page ${n}`, time: n }));

    expect(searchSpace("page", { ...none, pages })).toHaveLength(10);
    expect(searchSpace("page", { ...none, pages }, 3).map((r) => r.title)).toEqual(["Page 29", "Page 28", "Page 27"]);
  });

  it("answers in under 5 ms for 500 entries and 5,000 visited rows", () => {
    const sources: SearchSources = {
      entries: Array.from({ length: 500 }, (_, n) => ({
        id: `e${n}`,
        title: `Entry ${n} about something`,
        url: `https://entries.example/${n}`,
        open: n % 3 === 0,
      })),
      tabs: Array.from({ length: 50 }, (_, n) => ({ id: n, title: `Tab ${n}`, url: `https://tabs.example/${n}` })),
      pages: Array.from({ length: 5_000 }, (_, n) => ({
        url: `https://pages.example/${n}/some/longer/path?q=${n}`,
        title: `Visited page number ${n} with a title`,
        time: n,
      })),
    };
    // Each query's fastest of five runs, after twenty to warm up, as the
    // command bar searches on every key: the search's own time once the
    // JavaScript engine has optimised it, without the pauses other test files
    // cause while they run in parallel.
    const times = ["e", "page", "example", "entry 4", "zzz"].map((query) => {
      for (let i = 0; i < 20; i++) searchSpace(query, sources);
      const runs = Array.from({ length: 5 }, () => {
        const start = performance.now();
        searchSpace(query, sources);
        return performance.now() - start;
      });
      return Math.min(...runs);
    });

    expect(Math.max(...times)).toBeLessThan(5);
  });
});
