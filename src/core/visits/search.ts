// The command bar's search over the active Space (requirement 10): its pinned
// entries, its open tabs and its visited pages. A pure function, so the
// command bar's design may refine the ranking without touching the lists.
//
// The ranking:
// 1. The query is trimmed, lowercased and split into words; a blank query
//    finds nothing. A candidate matches when every word appears in its title
//    or its URL, ignoring case and accents ("cafe" finds "Café").
// 2. One row per URL: an open pinned entry wins over an open tab, which wins
//    over a closed pinned entry, which wins over a visited page; so an open
//    page is focused, never opened twice.
// 3. Prefix matches first: the title, or the URL without its scheme and
//    "www.", starts with the whole query. Then matches where a word of the
//    title or URL starts with the query's first word. Then every other match.
// 4. Within each of those, open tabs first, then pinned entries, then
//    visited pages; then the most recently visited first, by the time the
//    Space last visited the URL (never, for a page it has no row for).

import type { VisitedPage } from "./visited";

/** What the search looks through: the active Space's lists. */
export interface SearchSources {
  /** The Space's pinned entries, at any depth of its folder. */
  entries: { id: string; title: string; url: string; open: boolean; tabId?: number; favIconUrl?: string }[];
  /** The Space's open temporary tabs. */
  tabs: { id: number; title: string; url: string; favIconUrl?: string }[];
  /** The Space's visited pages. */
  pages: VisitedPage[];
}

/** The favicon a result carries when its source has one (ARC-100). */
type WithFavicon = { favIconUrl?: string };

/**
 * A match, with what opening it does: focus its open tab, open the pinned
 * entry as its bound tab, or open the page in a new temporary tab.
 */
export type SearchResult = WithFavicon &
  (
    | { kind: "tab"; tabId: number; title: string; url: string; opens: "focusTab" }
    | { kind: "entry"; entryId: string; title: string; url: string; opens: "focusTab" | "openEntry" }
    | { kind: "page"; title: string; url: string; opens: "openPage" }
  );

/** The source's favicon as a result's field, or nothing when it has none. */
const faviconOf = ({ favIconUrl }: WithFavicon): WithFavicon => (favIconUrl === undefined ? {} : { favIconUrl });

/** The results returned when the caller names no limit. */
export const SEARCH_LIMIT = 10;

interface Candidate {
  result: SearchResult;
  /** The entry or tab it was made from, whose folded text is kept. */
  source: { title: string; url: string };
  /** Lower wins when two candidates have the same URL. */
  precedence: number;
  /** The tabs-entries-pages order within the same rank. */
  kindOrder: number;
}

interface Ranked {
  /** A tab or entry's result, or the visited page whose result is made only once it is among the best. */
  match: SearchResult | VisitedPage;
  rank: number;
  time: number;
  kindOrder: number;
}


const ACCENTS = /\p{M}/gu;
/** Any character outside printable ASCII: only such text can carry an accent. */
const NON_ASCII = /[^ -~]/;
/** A run of characters that are no letter or digit: what separates words. */
const SEPARATORS = /[^\p{L}\p{N}]+/gu;

/** Text in lower case without accents, as the search compares it. */
function fold(text: string): string {
  const lower = text.toLowerCase();
  return NON_ASCII.test(lower) ? lower.normalize("NFD").replace(ACCENTS, "") : lower;
}

/** Folded text with every word after one space, so " word" finds a word that starts there. */
const wordStarts = (folded: string): string => ` ${folded.replace(SEPARATORS, " ")}`;

/** Where the URL's address starts, after its scheme and "www.". */
function addressStart(url: string): number {
  const scheme = url.indexOf("://");
  const at = scheme === -1 ? 0 : scheme + 3;
  return url.startsWith("www.", at) ? at + 4 : at;
}

/** What the search compares of a row, worked out once per row. */
interface Folded {
  /** The title and the URL, folded, one line each. */
  text: string;
  title: string;
  /** The URL's address without scheme and "www.", folded. */
  address: string;
  /** The title's and the URL's words, each after one space. */
  starts: string;
}

/**
 * Each row's folded text, kept while the row object lives, so a query folds a
 * row only once. Rows are never changed in place: the visited pages replace a
 * row on a new visit.
 */
const foldedRows = new WeakMap<object, Folded>();

function folded(row: { title: string; url: string }): Folded {
  let known = foldedRows.get(row);
  if (!known) {
    const title = fold(row.title);
    const url = fold(row.url);
    known = { text: `${title}\n${url}`, title, address: url.slice(addressStart(url)), starts: wordStarts(`${title} ${url}`) };
    foldedRows.set(row, known);
  }
  return known;
}

/** The folded query: the whole of it, its words, and its first word's start as `starts` holds it. */
interface Query {
  whole: string;
  words: string[];
  firstStart: string;
}

/** The rank of a match, lower first, or undefined when it does not match. */
function rank(row: Folded, query: Query): number | undefined {
  for (const word of query.words) if (!row.text.includes(word)) return undefined;
  if (row.title.startsWith(query.whole) || row.address.startsWith(query.whole)) return 0;
  return row.starts.includes(query.firstStart) ? 1 : 2;
}

/** Whether a match of this rank, kind and time comes before `b` in the results. */
const before = (rank: number, kindOrder: number, time: number, b: Ranked): boolean =>
  rank !== b.rank ? rank < b.rank : kindOrder !== b.kindOrder ? kindOrder < b.kindOrder : time > b.time;

/** The best `limit` of the matches, in order, without sorting them all or making a result for the others. */
class Top {
  private readonly items: Ranked[] = [];

  constructor(private readonly limit: number) {}

  add(match: Ranked["match"], rank: number, time: number, kindOrder: number): void {
    const { items, limit } = this;
    if (items.length === limit && !before(rank, kindOrder, time, items[limit - 1]!)) return;
    let at = items.length;
    while (at > 0 && before(rank, kindOrder, time, items[at - 1]!)) at--;
    items.splice(at, 0, { match, rank, time, kindOrder });
    if (items.length > limit) items.pop();
  }

  results(): SearchResult[] {
    return this.items.map(({ match }) =>
      "kind" in match ? match : { kind: "page", title: match.title, url: match.url, opens: "openPage", ...faviconOf(match) },
    );
  }
}

/** The active Space's best matches for the query, at most `limit`. */
export function searchSpace(query: string, sources: SearchSources, limit = SEARCH_LIMIT): SearchResult[] {
  const typed = fold(query.trim());
  if (typed === "" || limit <= 0) return [];
  const words = typed.split(/\s+/);
  const folding: Query = { whole: typed, words, firstStart: wordStarts(words[0]!).trimEnd() };

  // The open tabs and pinned entries, one per URL; a visited page with the same URL is left out.
  const best = new Map<string, Candidate>();
  const offer = (candidate: Candidate) => {
    const known = best.get(candidate.result.url);
    if (!known || candidate.precedence < known.precedence) best.set(candidate.result.url, candidate);
  };
  for (const source of sources.entries) {
    const { id, title, url, open } = source;
    const opens = open ? "focusTab" : "openEntry";
    const result: SearchResult = { kind: "entry", entryId: id, title, url, opens, ...faviconOf(source) };
    offer({ result, source, precedence: open ? 0 : 2, kindOrder: 1 });
  }
  for (const source of sources.tabs) {
    const { id, title, url } = source;
    const result: SearchResult = { kind: "tab", tabId: id, title, url, opens: "focusTab", ...faviconOf(source) };
    offer({ result, source, precedence: 1, kindOrder: 0 });
  }

  const top = new Top(limit);
  const visitedAt = new Map<string, number>();
  for (const page of sources.pages) {
    if (best.has(page.url)) {
      visitedAt.set(page.url, page.time);
      continue;
    }
    const found = rank(folded(page), folding);
    if (found !== undefined) top.add(page, found, page.time, 2);
  }
  for (const { result, source, kindOrder } of best.values()) {
    const found = rank(folded(source), folding);
    if (found !== undefined) top.add(result, found, visitedAt.get(result.url) ?? 0, kindOrder);
  }
  return top.results();
}
