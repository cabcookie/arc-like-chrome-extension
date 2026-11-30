# 2026-11-30 · ARC-61 · The pinned tree has one tab stop, on the focused tree item, and the arrow keys move the focus within it

- Decided by: coding agent on ARC-61
- Why: the keyboard focus sits on each row's `role="treeitem"` element (`TreeNode.svelte`), with `tabindex` 0 on the focused row, or the first row on screen, and -1 on every other (`tree-keys.svelte.ts`), as WAI-ARIA's tree pattern has it; a screen reader then reads the tree item, its level and whether it is expanded, Tab leaves the tree in one step, and the keys are handled only when the tree item itself has the focus, so a row's buttons and a folder's name field keep theirs; a later list the keyboard moves through, such as the temporary tabs, follows the same pattern
- Instead of: a tab stop on every row's inner `div`, as frame 17's markup draws it, which takes one Tab per pinned tab to pass the tree and puts the focus on an element a screen reader announces as nothing
- Topics: sidebar, keyboard, accessibility
