// The split pairs in storage.session (ARC-87). Firefox suspends an idle
// background script and starts it again on the next event; storage.session
// outlives that, so the core that starts again knows the pairs. It is
// cleared when Firefox restarts, which ends every pair, and when the
// extension reloads or updates.

import type { StorageAdapter } from "../adapter";
import type { Pair } from "./tiling";

export const SPLIT_PAIRS_KEY = "splitPairs";
const SPLIT_PAIRS_VERSION = 1;

interface StoredPairs {
  version: typeof SPLIT_PAIRS_VERSION;
  /** Each pair as [left, right] window ids. */
  pairs: [number, number][];
}

const isWindowId = (value: unknown): value is number => Number.isInteger(value);

/** The stored pairs; none when nothing readable is stored. */
export async function readPairs(session: StorageAdapter): Promise<Pair[]> {
  const stored = (await session.get(SPLIT_PAIRS_KEY)) as Partial<StoredPairs> | undefined;
  if (stored?.version !== SPLIT_PAIRS_VERSION || !Array.isArray(stored.pairs)) return [];
  return stored.pairs
    .filter((pair): pair is [number, number] => Array.isArray(pair) && isWindowId(pair[0]) && isWindowId(pair[1]))
    .map(([left, right]) => ({ left, right }));
}

export async function writePairs(session: StorageAdapter, pairs: readonly Pair[]): Promise<void> {
  const stored: StoredPairs = { version: SPLIT_PAIRS_VERSION, pairs: pairs.map(({ left, right }) => [left, right]) };
  await session.set(SPLIT_PAIRS_KEY, stored);
}
