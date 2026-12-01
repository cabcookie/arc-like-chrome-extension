import type { VisitedPage } from "./visited";

export interface SearchSources {
  entries: { id: string; title: string; url: string; open: boolean; tabId?: number }[];
  tabs: { id: number; title: string; url: string }[];
  pages: VisitedPage[];
}

export type SearchResult =
  | { kind: "tab"; tabId: number; title: string; url: string; opens: "focusTab" }
  | { kind: "entry"; entryId: string; title: string; url: string; opens: "focusTab" | "openEntry" }
  | { kind: "page"; title: string; url: string; opens: "openPage" };

export function searchSpace(_query: string, _sources: SearchSources, _limit?: number): SearchResult[] {
  return [];
}
