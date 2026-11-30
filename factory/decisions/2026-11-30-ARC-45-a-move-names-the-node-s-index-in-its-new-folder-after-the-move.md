# 2026-11-30 · ARC-45 · A move of a pinned entry or folder names the node's index in its new folder once it has moved, as Firefox's bookmarks.move takes it

- Decided by: coding agent on ARC-45
- Why: the sidebar works out a drop from the tree the core sent (`dropMove` in `src/entrypoints/sidepanel/drop.ts`) and sends it as `movePinned { id, parentId, index }`; the core passes the index on to `Pinned.move` unchanged, and Firefox reads it as the final place, which the headless Firefox test confirms by dragging a row down within its folder; a later keyboard move or Chrome adapter takes the same meaning, and the Chrome adapter converts it, since Chrome counts the moved node's old place
- Instead of: the index of the gap before the move ("insert before the node now at index"), which needs the core or the adapter to correct every move down within the same folder
- Topics: sidebar, bookmarks, messages
