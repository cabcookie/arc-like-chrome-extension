# 2026-11-30 · ARC-59 · An import answers its own request with the import's id, its count and the undo's end, and its copies are never taken for pins

- Decided by: coding agent on ARC-59
- Why: the panel that asked shows the undo bar from the answer of `importFolder` (`{ importId, count, undoUntil }`) and sends `undoImport { importId }`, so no report over the "sidebar" port is needed (ARC-46 keeps reports for what Firefox starts); the import runs in the pinned entries' queue, holds their change listeners until it ends, so a folder of 500 bookmarks sends the sidebar one state, and marks each copy so that a copy of the active tab's page never binds that tab or moves to another Space (ARC-51)
- Instead of: an "imported" report to every open panel, or letting the pin rule see each copy as a new bookmark of the active tab
- Topics: import, sidebar, messages, pinning
