// An item of the sidebar's own menu (ARC-48, Menu.svelte).

/**
 * A menu item, or "line": the thin line that sets destructive items apart. A
 * `disabled` item shows grey and runs nothing, as Delete Space… on the last Space.
 * A `hint` names the item's key, grey at its end, as F2 after Rename (ARC-72).
 */
export type MenuItem =
  | { label: string; hint?: string; destructive?: boolean; disabled?: boolean; run: () => void }
  | "line";
