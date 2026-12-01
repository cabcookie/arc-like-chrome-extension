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
  entries: { id: string; title: string; url: string; open: boolean; tabId?: number }[];
  /** The Space's open temporary tabs. */
  tabs: { id: number; title: string; url: string }[];
  /** The Space's visited pages. */
  pages: VisitedPage[];
}

/**
 * A match, with what opening it does: focus its open tab, open the pinned
 * entry as its bound tab, or open the page in a new temporary tab.
 */
export type SearchResult =
  | { kind: "tab"; tabId: number; title: string; url: string; opens: "focusTab" }
  | { kind: "entry"; entryId: string; title: string; url: string; opens: "focusTab" | "openEntry" }
  | { kind: "page"; title: string; url: string; opens: "openPage" };

/** The results returned when the caller names no limit. */
export const SEARCH_LIMIT = 10;

interface Candidate {
  result: SearchResult;
  /** Lower wins when two candidates have the same URL. */
  precedence: number;
  /** The tabs-entries-pages order within the same rank. */
  kindOrder: number;
}

interface Ranked {
  result: SearchResult;
  rank: number;
  time: number;
  kindOrder: number;
}

const LETTER_OR_DIGIT = /[\p{L}\p{N}]/u;

/** Whether the character code is a letter or digit; a quick path for ASCII. */
function isWordCharacter(text: string, at: number): boolean {
  const code = text.charCodeAt(at);
  if (code < 128) return (code >= 48 && code <= 57) || (code >= 97 && code <= 122) || (code >= 65 && code <= 90);
  return LETTER_OR_DIGIT.test(text[at]!);
}

/** Whether `word` starts at a word boundary in `text`: at its start or after a character that is no letter or digit. */
function startsWord(text: string, word: string): boolean {
  for (let at = text.indexOf(word); at !== -1; at = text.indexOf(word, at + 1)) {
    if (at === 0 || !isWordCharacter(text, at - 1)) return true;
  }
  return false;
}

const ACCENTS = /\p{M}/gu;
/** Any character outside printable ASCII: only such text can carry an accent. */
const NON_ASCII = /[^ -~]/;

/** Text in lower case without accents, as the search compares it. */
function fold(text: string): string {
  const lower = text.toLowerCase();
  return NON_ASCII.test(lower) ? lower.normalize("NFD").replace(ACCENTS, "") : lower;
}

/**
 * Each row's title and URL in lower case, kept while the row object lives, so
 * a query lowercases a row only once. Rows are never changed in place: the
 * visited pages replace a row on a new visit.
 */
const lowered = new WeakMap<object, { title: string; url: string }>();

function lower(row: { title: string; url: string }): { title: string; url: string } {
  let known = lowered.get(row);
  if (!known) {
    known = { title: fold(row.title), url: fold(row.url) };
    lowered.set(row, known);
  }
  return known;
}

/** Where the URL's address starts, after its scheme and "www.". */
function addressStart(url: string): number {
  const scheme = url.indexOf("://");
  const at = scheme === -1 ? 0 : scheme + 3;
  return url.startsWith("www.", at) ? at + 4 : at;
}

/** The rank of a match, lower first, or undefined when it does not match. */
function rank(title: string, url: string, query: string, words: string[]): number | undefined {
  for (const word of words) if (!title.includes(word) && !url.includes(word)) return undefined;
  if (title.startsWith(query) || url.startsWith(query, addressStart(url))) return 0;
  const first = words[0]!;
  return startsWord(title, first) || startsWord(url, first) ? 1 : 2;
}

/** Whether `a` comes before `b` in the results. */
const before = (a: Ranked, b: Ranked): boolean =>
  a.rank !== b.rank ? a.rank < b.rank : a.kindOrder !== b.kindOrder ? a.kindOrder < b.kindOrder : a.time > b.time;

/** The best `limit` of the matches, in order, without sorting them all. */
class Top {
  readonly items: Ranked[] = [];

  constructor(private readonly limit: number) {}

  add(item: Ranked): void {
    const { items, limit } = this;
    if (items.length === limit && !before(item, items[limit - 1]!)) return;
    let at = items.length;
    while (at > 0 && before(item, items[at - 1]!)) at--;
    items.splice(at, 0, item);
    if (items.length > limit) items.pop();
  }
}

/** The active Space's best matches for the query, at most `limit`. */
export function searchSpace(query: string, sources: SearchSources, limit = SEARCH_LIMIT): SearchResult[] {
  const typed = fold(query.trim());
  if (typed === "" || limit <= 0) return [];
  const words = typed.split(/\s+/);

  // The open tabs and pinned entries, one per URL; a visited page with the same URL is left out.
  const best = new Map<string, Candidate>();
  const offer = (candidate: Candidate) => {
    const known = best.get(candidate.result.url);
    if (!known || candidate.precedence < known.precedence) best.set(candidate.result.url, candidate);
  };
  for (const { id, title, url, open } of sources.entries) {
    const opens = open ? "focusTab" : "openEntry";
    offer({ result: { kind: "entry", entryId: id, title, url, opens }, precedence: open ? 0 : 2, kindOrder: 1 });
  }
  for (const { id, title, url } of sources.tabs) {
    offer({ result: { kind: "tab", tabId: id, title, url, opens: "focusTab" }, precedence: 1, kindOrder: 0 });
  }

  const top = new Top(limit);
  const visitedAt = new Map<string, number>();
  for (const page of sources.pages) {
    const { title, url, time } = page;
    if (best.has(url)) {
      visitedAt.set(url, time);
      continue;
    }
    const low = lower(page);
    const found = rank(low.title, low.url, typed, words);
    if (found !== undefined) top.add({ result: { kind: "page", title, url, opens: "openPage" }, rank: found, time, kindOrder: 2 });
  }
  for (const { result, kindOrder } of best.values()) {
    const low = lower(result);
    const found = rank(low.title, low.url, typed, words);
    if (found !== undefined) top.add({ result, rank: found, time: visitedAt.get(result.url) ?? 0, kindOrder });
  }
  return top.items.map(({ result }) => result);
}
