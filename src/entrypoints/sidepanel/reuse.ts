// The core sends the sidebar's whole state after every change, as new
// objects (ARC-33). Keeping the old object of every part that did not change
// lets Svelte redraw only what did: with 500 pinned entries, one entry's tab
// opening redraws that entry, not the tree (principle 5).

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

/**
 * The new value, with every part equal to the old one's replaced by the old
 * object; the old value itself when nothing changed. Values are plain data,
 * as JSON carries them.
 */
export function reuseUnchanged<T>(before: unknown, next: T): T {
  if (Object.is(before, next)) return next;
  if (Array.isArray(next)) {
    if (!Array.isArray(before)) return next;
    const items = next.map((item, i) => reuseUnchanged(before[i], item));
    const same = items.length === before.length && items.every((item, i) => item === before[i]);
    return (same ? before : items) as T;
  }
  if (isObject(next)) {
    if (!isObject(before) || Array.isArray(before)) return next;
    const keys = Object.keys(next);
    const fields = Object.fromEntries(keys.map((key) => [key, reuseUnchanged(before[key], next[key])]));
    const same =
      keys.length === Object.keys(before).length && keys.every((key) => key in before && fields[key] === before[key]);
    return (same ? before : fields) as T;
  }
  return next;
}
