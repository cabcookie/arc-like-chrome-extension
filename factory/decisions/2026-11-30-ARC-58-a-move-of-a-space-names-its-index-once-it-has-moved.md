# 2026-11-30 · ARC-58 · A move of a Space names the Space's index in the order once it has moved, as a move of a pinned entry does

- Decided by: coding agent on ARC-58
- Why: the sidebar sends `moveSpace { spaceId, index }` from a drop on a dot and from Move left and Move right; the core's `Spaces.move` takes the index as the final place and stores the whole order through `Spaces.reorder`, so the drag, the menu and any later keyboard move share one meaning with ARC-45's `movePinned`
- Instead of: sending the whole new order of ids from the sidebar, which lets a stale panel overwrite a change it has not seen yet
- Topics: spaces, sidebar, messages
