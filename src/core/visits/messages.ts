// The messages the command bar sends to search the active Space and to open
// what it found (requirement 10). The bar itself is built later (ARC-79 builds
// only the core).

/** Asks for the active Space's best matches for the query; the answer is a SearchResult[]. */
export type SearchSpaceRequest = { type: "searchSpace"; query: string; limit?: number };

/** What the command bar asks to open: a result it was given, or the text typed. */
export type SearchTarget =
  | { kind: "tab"; tabId: number }
  | { kind: "entry"; entryId: string }
  | { kind: "page"; url: string }
  | { kind: "text"; text: string };

/**
 * Asks to open a search result or the typed text. From the extension's new
 * tab page, `newTab` is that page's tab (ARC-95, choice 29): a page opens in
 * it, and a tab the result focuses closes it.
 */
export type OpenSearchResultRequest = { type: "openSearchResult"; result: SearchTarget; newTab?: number };

/** Empties every Space's list of visited pages at once ("Forget visited pages"). */
export type ForgetVisitedPagesRequest = { type: "forgetVisitedPages" };

/** Asks whether any Space's list of visited pages holds a page; the answer is `{ held }`. */
export type VisitedPagesHeldRequest = { type: "visitedPagesHeld" };

/** Reported to the open option pages when the answer to VisitedPagesHeldRequest changes (ARC-97). */
export type VisitedPagesChangedReport = { type: "visitedPagesChanged"; held: boolean };

const ofType = (message: unknown, type: string): message is Record<string, unknown> =>
  typeof message === "object" && message !== null && (message as { type?: unknown }).type === type;

export function isSearchSpaceRequest(message: unknown): message is SearchSpaceRequest {
  return (
    ofType(message, "searchSpace") &&
    typeof message.query === "string" &&
    (message.limit === undefined || Number.isInteger(message.limit))
  );
}

function isSearchTarget(target: unknown): target is SearchTarget {
  if (typeof target !== "object" || target === null) return false;
  const t = target as Record<string, unknown>;
  switch (t.kind) {
    case "tab":
      return Number.isInteger(t.tabId);
    case "entry":
      return typeof t.entryId === "string";
    case "page":
      return typeof t.url === "string";
    case "text":
      return typeof t.text === "string";
    default:
      return false;
  }
}

export function isOpenSearchResultRequest(message: unknown): message is OpenSearchResultRequest {
  return (
    ofType(message, "openSearchResult") &&
    isSearchTarget(message.result) &&
    (message.newTab === undefined || Number.isInteger(message.newTab))
  );
}

export function isForgetVisitedPagesRequest(message: unknown): message is ForgetVisitedPagesRequest {
  return ofType(message, "forgetVisitedPages");
}

export function isVisitedPagesHeldRequest(message: unknown): message is VisitedPagesHeldRequest {
  return ofType(message, "visitedPagesHeld");
}
