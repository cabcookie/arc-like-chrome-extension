// An item of the sidebar's own menu (ARC-48, Menu.svelte).

/** A menu item, or "line": the thin line that sets destructive items apart. */
export type MenuItem = { label: string; destructive?: boolean; run: () => void } | "line";
