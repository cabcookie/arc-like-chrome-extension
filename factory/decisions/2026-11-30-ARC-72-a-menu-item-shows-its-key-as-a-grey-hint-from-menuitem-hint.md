# 2026-11-30 · ARC-72 · A menu item names its key with MenuItem's `hint`, shown grey at the item's end and as its aria-keyshortcuts

- Decided by: coding agent on ARC-72
- Why: frame 20 shows F2 after Rename, and later menus, such as the temporary tab's menu of ARC-73, are built from the same `Menu.svelte` (ARC-48); the hint is part of the item, so each menu names its keys the same way, and a screen reader hears the key through `aria-keyshortcuts`
- Instead of: putting the key into the item's label, which a screen reader reads as part of the item's name and tests would compare as one string
- Topics: sidebar, components, keyboard
