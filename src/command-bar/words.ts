// Every word the command bar shows, as docs/design/sidebar.md's "Every word"
// gives it (ARC-82), and the line for a bar whose experimental feature is off.

import type { SearchResult } from "../core/visits/search";
import type { LastLine } from "./list";

/** The empty field's grey text. */
export const placeholder = (space: string): string => `Search “${space}” or enter an address`;

/** The grey line above the last line when nothing matches. */
export const nothingMatches = (space: string): string => `Nothing in “${space}” matches.`;

/** The kind at the end of a result's row. */
export const KIND: Record<SearchResult["kind"], string> = { entry: "Pinned tab", tab: "Open tab", page: "Visited" };

/** The last line's words: open the address, or search the web for the text with the default engine. */
export function lastLineWords(last: LastLine, engine: string | undefined): string {
  if (last.kind === "open") return `Open ${last.address}`;
  return engine === undefined ? `Search “${last.text}”` : `Search “${last.text}” with ${engine}`;
}

/** The hint at the end of the last line: the key that runs it from anywhere in the list. */
export const runLastHint = (mac: boolean): string => (mac ? "⌘↵" : "Ctrl+Enter");

/** The bar's only line while the experimental feature "command-bar" is off (ARC-91). */
export const OFF = "The command bar is off. Turn on Experimental features in the extension's settings.";
