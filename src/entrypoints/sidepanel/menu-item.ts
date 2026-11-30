// An item of the sidebar's own menu (ARC-48, Menu.svelte).

/**
 * A menu item, or "line": the thin line that sets destructive items apart. A
 * `disabled` item shows grey and runs nothing, as Delete Space… on the last Space.
 */
export type MenuItem = { label: string; destructive?: boolean; disabled?: boolean; run: () => void } | "line";
