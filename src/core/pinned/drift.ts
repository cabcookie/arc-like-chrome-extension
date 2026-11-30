// Drift (GENESIS.md, requirement 4): a bound tab that shows another page than
// its pinned entry's.

/** Whether a bound tab showing `tabUrl` has drifted from its entry's `entryUrl`. */
export function drifted(entryUrl: string, tabUrl: string): boolean {
  return entryUrl !== tabUrl;
}
