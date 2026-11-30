# 2026-11-30 · ARC-48 · Every menu and every confirmation in the sidebar is built from Menu.svelte and ConfirmCard.svelte

- Decided by: coding agent on ARC-48
- Why: the ticket asks for shared parts that sidebar part 2b (ARC-49, Spaces) reuses; `Menu.svelte` takes items (label, `destructive`, `run`) and `"line"` (from `menu-item.ts`), opens at a point and stays inside the sidebar, and handles arrows, Enter, Esc and a click outside; `ConfirmCard.svelte` takes a heading, lines, an optional red `warning` line and the red button's words, puts the focus on Cancel and cancels on Esc; which menu is open and which confirmation waits is passing state of the panel (`folder-editing.svelte.ts` for folders), while every change still goes to the core as a request
- Instead of: a menu and a card per feature, or the browser's own context menu (`menus` permission) and `confirm()` dialog, which the approved mock-up does not show
- Topics: sidebar, components
