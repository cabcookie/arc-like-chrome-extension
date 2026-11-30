// The bindings of pinned entries to their bound tabs, in one storage.local
// key written whole after every change (GENESIS.md, Data). Tab ids last only
// until Firefox restarts, so after a start each stored binding is matched to
// an open tab again.

import type { StorageAdapter, Tab } from "../adapter";

export const BINDINGS_KEY = "bindings";
export const BINDINGS_VERSION = 1;

export interface Binding {
  /** The pinned entry: its bookmark id. */
  entryId: string;
  /** The bound tab, as long as Firefox runs. */
  tabId: number;
  /**
   * The bound tab's URL as last known, which finds the tab again after a
   * restart. The entry's URL when the tab opens; it follows the tab as it
   * navigates, and differs from the entry's URL while the tab drifted
   * (requirement 4).
   */
  url: string;
  /** The bound tab's title as last known, once the tab reported one. */
  title?: string;
  /** The container the bound tab is in: its Space's. */
  containerId: string;
}

export interface StoredBindings {
  version: typeof BINDINGS_VERSION;
  bindings: Binding[];
}

function isBinding(value: unknown): value is Binding {
  if (typeof value !== "object" || value === null) return false;
  const binding = value as Record<string, unknown>;
  return (
    typeof binding.entryId === "string" &&
    typeof binding.tabId === "number" &&
    typeof binding.url === "string" &&
    (binding.title === undefined || typeof binding.title === "string") &&
    typeof binding.containerId === "string"
  );
}

/** Reads the stored bindings; anything unreadable counts as none. */
export async function readBindings(storage: StorageAdapter): Promise<Binding[]> {
  const value = (await storage.get(BINDINGS_KEY)) as Partial<StoredBindings> | undefined;
  if (typeof value !== "object" || value === null || value.version !== BINDINGS_VERSION) return [];
  return Array.isArray(value.bindings) ? value.bindings.filter(isBinding) : [];
}

export async function writeBindings(storage: StorageAdapter, bindings: Binding[]): Promise<void> {
  const stored: StoredBindings = { version: BINDINGS_VERSION, bindings };
  await storage.set(BINDINGS_KEY, stored);
}

/**
 * Matches stored bindings to the open tabs.
 *
 * When Firefox ran on since the bindings were stored (`tabIdsKept`), a
 * binding keeps the tab with its id in its container, whatever page the tab
 * shows now: it may have navigated while the core was not running, and the
 * binding then follows its URL and title, so the entry shows as drifted. A
 * tab whose title is its entry's name (`names`, by entry id) still shows the
 * name from before (ARC-76, ARC-77): the binding keeps the title it had. A
 * binding whose tab is gone is dropped.
 *
 * Otherwise (Firefox restarted and gave the tabs new ids) a binding keeps a
 * tab with its id that still shows its URL in its container, else takes a tab
 * of its URL in its container that no other binding has, else it is dropped.
 * No tab is bound twice.
 */
export function rebind(
  stored: Binding[],
  tabs: Tab[],
  { tabIdsKept, names = new Map() }: { tabIdsKept: boolean; names?: ReadonlyMap<string, string> },
): Binding[] {
  if (tabIdsKept) return stored.flatMap((binding) => keepById(binding, tabs, names.get(binding.entryId)));
  const shows = (tab: Tab, binding: Binding) =>
    tab.url === binding.url && tab.containerId === binding.containerId;
  const taken = new Set<number>();
  const matched = new Map<Binding, Tab>();
  for (const binding of stored) {
    const same = tabs.find((tab) => tab.id === binding.tabId && shows(tab, binding));
    if (same && !taken.has(same.id)) {
      taken.add(same.id);
      matched.set(binding, same);
    }
  }
  for (const binding of stored) {
    if (matched.has(binding)) continue;
    const other = tabs.find((tab) => !taken.has(tab.id) && shows(tab, binding));
    if (other) {
      taken.add(other.id);
      matched.set(binding, other);
    }
  }
  return stored.flatMap((binding) => {
    const tab = matched.get(binding);
    return tab ? [{ ...binding, tabId: tab.id }] : [];
  });
}

/**
 * The binding on the tab with its id in its container, following the tab's
 * page, but never taking the entry's name as the page's title; none when the
 * tab is gone.
 */
function keepById(binding: Binding, tabs: Tab[], name: string | undefined): Binding[] {
  const tab = tabs.find((t) => t.id === binding.tabId && t.containerId === binding.containerId);
  if (!tab) return [];
  if (tab.url === undefined) return [binding];
  const kept: Binding = { ...binding, url: tab.url };
  const title = tab.title === undefined || tab.title === name ? binding.title : tab.title;
  if (title !== undefined) kept.title = title;
  return [kept];
}
