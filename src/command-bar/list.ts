// The command bar's list (ARC-91, choices 31, 32 and 34): the core's results,
// best match first, at most 8, followed by the last line, which searches the
// web for the text or opens it when it is an address. The empty field lists
// nothing; with text but no result, a line says so and the last line is
// selected.

import { addressToUrl } from "../core/sidebar/address";
import type { SearchResult } from "../core/visits/search";

/** The most results the bar lists: 8 fit over a laptop's page without scrolling (choice 31). */
export const BAR_RESULTS = 8;

/** The last line: open the text as an address, or search the web for it. */
export type LastLine = { kind: "open"; address: string } | { kind: "search"; text: string };

/** The last line for the typed text, read as the sidebar's address field reads it (ARC-50); none for blank text. */
export function lastLine(text: string): LastLine | undefined {
  const typed = text.trim();
  if (typed === "") return undefined;
  return addressToUrl(typed) === undefined ? { kind: "search", text: typed } : { kind: "open", address: typed };
}

export interface BarList {
  results: SearchResult[];
  last: LastLine | undefined;
  /** Whether the line "Nothing in “{space}” matches." shows. */
  nothing: boolean;
  /** The selected row, counting the results and then the last line; -1 when there is none. */
  selected: number;
}

/** What the bar lists for the typed text and the core's results. */
export function barList(text: string, results: readonly SearchResult[]): BarList {
  const last = lastLine(text);
  if (!last) return { results: [], last, nothing: false, selected: -1 };
  return { results: results.slice(0, BAR_RESULTS), last, nothing: results.length === 0, selected: 0 };
}
